-- Konta użytkowników, numery telefonów i wysłane alerty SMS.
create table public.ustawienia (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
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
create table public.telefony (
  user_id uuid primary key references auth.users on delete cascade,
  numer text not null unique check (numer ~ '^[0-9]{10,14}$'),
  potwierdzono timestamptz not null default now()
);
create table public.kody (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users on delete set null, -- wpis zostaje do 2 dni, żeby usunięcie konta nie zerowało limitów
  numer text not null,
  skrot text not null,
  proby integer not null default 0,
  uzyty boolean not null default false,
  utworzono timestamptz not null default now()
);
create index kody_user on public.kody (user_id, utworzono desc);
create index kody_czas on public.kody (utworzono);
create table public.wyslane (
  user_id uuid not null references auth.users on delete cascade,
  dzien date not null,
  pora text not null check (pora in ('dzien', 'noc')),
  osrodek integer not null,
  wyslano timestamptz not null default now(),
  primary key (user_id, dzien, pora)
);

alter table public.ustawienia enable row level security;
alter table public.telefony enable row level security;
alter table public.kody enable row level security;
alter table public.wyslane enable row level security;

revoke all on public.ustawienia, public.telefony, public.kody, public.wyslane from anon, authenticated;
grant select, insert, update on public.ustawienia to authenticated;
grant select on public.telefony to authenticated;
grant all on public.ustawienia, public.telefony, public.kody, public.wyslane to service_role;

create policy "własne ustawienia: odczyt" on public.ustawienia for select to authenticated using ((select auth.uid()) = user_id);
create policy "własne ustawienia: zapis" on public.ustawienia for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "własne ustawienia: zmiana" on public.ustawienia for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "własny numer: odczyt" on public.telefony for select to authenticated using ((select auth.uid()) = user_id);

-- Zapisuje nowy kod, o ile nie przekroczono limitów. Zwraca 'ok', 'czekaj' lub 'limit'.
create function public.zamow_kod(p_user uuid, p_numer text, p_skrot text) returns text
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(727001);
  delete from public.kody where utworzono < now() - interval '2 days';
  if exists (select 1 from public.kody where user_id = p_user and utworzono > now() - interval '60 seconds') then
    return 'czekaj';
  end if;
  if (select count(*) from public.kody where user_id = p_user and utworzono > now() - interval '1 day') >= 3
     or (select count(*) from public.kody where numer = p_numer and utworzono > now() - interval '1 day') >= 3
     or (select count(*) from public.kody where utworzono > now() - interval '1 day') >= 100 then
    return 'limit';
  end if;
  insert into public.kody (user_id, numer, skrot) values (p_user, p_numer, p_skrot);
  return 'ok';
end $$;

-- Sprawdza ostatni kod (10 minut, 5 prób) i przypisuje numer do konta.
create function public.potwierdz_kod(p_user uuid, p_skrot text) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare k public.kody;
begin
  update public.kody set proby = proby + 1
    where id = (select id from public.kody where user_id = p_user order by utworzono desc, id desc limit 1)
      and not uzyty and proby < 5 and utworzono > now() - interval '10 minutes'
    returning * into k;
  if k.id is null or k.skrot <> p_skrot then
    return false;
  end if;
  update public.kody set uzyty = true where id = k.id;
  update public.ustawienia set sms = false
    where user_id in (select user_id from public.telefony where numer = k.numer and user_id <> p_user);
  delete from public.telefony where numer = k.numer and user_id <> p_user;
  insert into public.telefony (user_id, numer) values (p_user, k.numer)
    on conflict (user_id) do update set numer = excluded.numer, potwierdzono = now();
  return true;
end $$;

revoke execute on function public.zamow_kod(uuid, text, text), public.potwierdz_kod(uuid, text) from public, anon, authenticated;
grant execute on function public.zamow_kod(uuid, text, text), public.potwierdz_kod(uuid, text) to service_role;
