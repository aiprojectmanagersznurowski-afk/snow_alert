-- Konta użytkowników, numery telefonów i wysłane alerty SMS. Do tabel sięgają tylko funkcje Neon (właściciel bazy).
begin;
create table konta (
  id uuid primary key default gen_random_uuid(),
  google text not null unique, -- stały identyfikator konta Google (pole "sub")
  email text not null,
  utworzono timestamptz not null default now()
);
-- Logowanie: jednorazowy kod powrotu ze strony Google (2 minuty), potem sesja. W bazie są tylko skróty SHA-256.
create table wejscia (
  skrot text primary key,
  user_id uuid not null references konta on delete cascade,
  wyzwanie text not null, -- skrót sekretu, który zna tylko przeglądarka rozpoczynająca logowanie
  utworzono timestamptz not null default now()
);
create table sesje (
  skrot text primary key,
  user_id uuid not null references konta on delete cascade,
  wygasa timestamptz not null default now() + interval '90 days'
);
create index sesje_user on sesje (user_id);
create table ustawienia (
  user_id uuid primary key references konta on delete cascade,
  sms boolean not null default false,
  jezyk text not null default 'pl' check (jezyk in ('pl', 'en')),
  kraje text[] not null default '{PL,CZ,SK,AT}'
    check (kraje <@ array['PL', 'CZ', 'SK', 'AT'] and cardinality(kraje) between 1 and 4),
  -- Miejscowość użytkownika: nazwa i jej środek zaokrąglony do ok. 1 km, nigdy dokładny adres.
  miejsce text check (char_length(miejsce) between 1 and 100),
  lat numeric(4, 2) check (lat between 40 and 60),
  lon numeric(4, 2) check (lon between 0 and 30),
  promien_km integer check (promien_km between 10 and 1000),
  min_dni integer not null default 1 check (min_dni between 1 and 5), -- ile dni jazdy z rzędu
  tylko_krzeslo boolean not null default true,
  w_dzien boolean not null default true,
  nocna boolean not null default false,
  zmieniono timestamptz not null default now(),
  check (num_nulls(miejsce, lat, lon) in (0, 3)),
  check (promien_km is null or lat is not null)
);
create table telefony (
  user_id uuid primary key references konta on delete cascade,
  numer text not null unique check (numer ~ '^[0-9]{10,14}$'),
  potwierdzono timestamptz not null default now()
);
create table kody (
  id bigint generated always as identity primary key,
  user_id uuid references konta on delete set null, -- wpis zostaje do 2 dni, żeby usunięcie konta nie zerowało limitów
  numer text not null,
  skrot text not null,
  proby integer not null default 0,
  uzyty boolean not null default false,
  utworzono timestamptz not null default now()
);
create index kody_user on kody (user_id, utworzono desc);
create index kody_czas on kody (utworzono);
create table wyslane (
  user_id uuid not null references konta on delete cascade,
  dzien date not null,
  pora text not null check (pora in ('dzien', 'noc')),
  osrodek integer not null,
  wyslano timestamptz not null default now(),
  primary key (user_id, dzien, pora)
);
-- Opłaty za sezon alertów SMS. Po usunięciu konta zostają bez powiązania z osobą, do rozliczeń.
create table platnosci (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references konta on delete set null,
  sezon text not null check (sezon ~ '^[0-9]{4}/[0-9]{2}$'),
  kwota_gr integer not null check (kwota_gr > 0), -- cena przed rabatem; zapłaconą kwotę zna Stripe
  testowa boolean not null,
  stan text not null default 'nowa' check (stan in ('nowa', 'wygasla', 'oplacona', 'zwrocona')),
  stripe_sesja text unique,
  stripe_platnosc text,
  sms integer not null default 0, -- wysłane alerty w tym sezonie
  utworzono timestamptz not null default now(), -- także chwila przyjęcia regulaminu
  oplacono timestamptz,
  zwrocono timestamptz
);
create unique index platnosci_jedna on platnosci (user_id, sezon, testowa) where stan in ('nowa', 'oplacona');

-- Zapisuje nowy kod, o ile nie przekroczono limitów. Zwraca 'ok', 'czekaj' lub 'limit'.
create function zamow_kod(p_user uuid, p_numer text, p_skrot text) returns text
language plpgsql set search_path = public as $$
begin
  perform pg_advisory_xact_lock(727001);
  if exists (select 1 from kody where user_id = p_user and utworzono > now() - interval '60 seconds') then
    return 'czekaj';
  end if;
  if (select count(*) from kody where user_id = p_user and utworzono > now() - interval '1 day') >= 3
     or (select count(*) from kody where numer = p_numer and utworzono > now() - interval '1 day') >= 3
     or (select count(*) from kody where utworzono > now() - interval '1 day') >= 100 then
    return 'limit';
  end if;
  insert into kody (user_id, numer, skrot) values (p_user, p_numer, p_skrot);
  return 'ok';
end $$;

-- Sprawdza ostatni kod (10 minut, 5 prób), przypisuje numer do konta i włącza alerty.
create function potwierdz_kod(p_user uuid, p_skrot text, p_jezyk text) returns boolean
language plpgsql set search_path = public as $$
declare k kody;
begin
  update kody set proby = proby + 1
    where id = (select id from kody where user_id = p_user order by utworzono desc, id desc limit 1)
      and not uzyty and proby < 5 and utworzono > now() - interval '10 minutes'
    returning * into k;
  if k.id is null or k.skrot <> p_skrot then
    return false;
  end if;
  update kody set uzyty = true where id = k.id;
  update ustawienia set sms = false
    where user_id in (select user_id from telefony where numer = k.numer and user_id <> p_user);
  delete from telefony where numer = k.numer and user_id <> p_user;
  insert into telefony (user_id, numer) values (p_user, k.numer)
    on conflict (user_id) do update set numer = excluded.numer, potwierdzono = now();
  insert into ustawienia (user_id, sms, jezyk) values (p_user, true, p_jezyk)
    on conflict (user_id) do update set sms = true;
  return true;
end $$;
commit;
