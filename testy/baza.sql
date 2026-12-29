\set ON_ERROR_STOP 1
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role; grant execute on all functions in schema auth to public;
\ir ../supabase/migrations/20261229160000_konta_i_alerty.sql
insert into auth.users values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
\set a '\'00000000-0000-0000-0000-000000000001\''
\set b '\'00000000-0000-0000-0000-000000000002\''
create function sprawdz(ok boolean, co text) returns void language plpgsql as $$ begin if ok is not true then raise exception 'BŁĄD: %', co; end if; raise notice 'ok: %', co; end $$;
set role service_role;
select sprawdz(zamow_kod(:a, '48601234567', 'x') = 'ok', 'pierwszy kod');
select sprawdz(zamow_kod(:a, '48601234567', 'x') = 'czekaj', 'odstęp 60 s');
select sprawdz(not potwierdz_kod(:a, 'zly'), 'zły kod odrzucony');
select sprawdz(not potwierdz_kod(:b, 'x'), 'kod innego konta odrzucony');
select sprawdz(potwierdz_kod(:a, 'x'), 'dobry kod przyjęty');
select sprawdz(not potwierdz_kod(:a, 'x'), 'kod działa tylko raz');
update kody set utworzono = now() - interval '11 minutes', uzyty = false, proby = 0;
select sprawdz(not potwierdz_kod(:a, 'x'), 'kod wygasa');
update kody set utworzono = now() - interval '2 minutes', proby = 5;
select sprawdz(not potwierdz_kod(:a, 'x'), 'pięć prób');
insert into ustawienia (user_id, sms) values (:a, true);
select sprawdz(zamow_kod(:b, '48601234567', 'y') = 'ok' and potwierdz_kod(:b, 'y'), 'przejęcie numeru po potwierdzeniu');
select sprawdz((select count(*) = 1 from telefony) and (select not sms from ustawienia where user_id = :a), 'stare konto traci numer i alerty');
update kody set utworzono = now() - interval '2 minutes';
select zamow_kod(:b, '48601234567', 'z'); update kody set utworzono = now() - interval '2 minutes';
select sprawdz(zamow_kod(:b, '48601234567', 'z') = 'limit', 'limit trzech kodów');
reset role; delete from auth.users where id = :b;
select sprawdz((select count(*) = 3 from kody) and (select count(*) = 0 from telefony), 'usunięcie konta kasuje numer, a limity zostają');
insert into auth.users values (:b); insert into telefony values (:b, '48601234567');
set role authenticated; set t.uid = '00000000-0000-0000-0000-000000000001';
select sprawdz((select count(*) = 0 from telefony), 'cudzy numer niewidoczny');
update ustawienia set sms = true, miejsce = 'Kraków', lat = 50.06, lon = 19.94, promien_km = 300, min_dni = 3;
select sprawdz((select promien_km = 300 and min_dni = 3 from ustawienia), 'własne ustawienia do zmiany');
do $$ begin update ustawienia set lat = null; raise exception 'BŁĄD: miejsce bez współrzędnych'; exception when check_violation then raise notice 'ok: miejsce tylko ze współrzędnymi'; end $$;
do $$ begin update ustawienia set miejsce = null, lat = null, lon = null; raise exception 'BŁĄD: promień bez miejsca'; exception when check_violation then raise notice 'ok: promień tylko z miejscem'; end $$;
do $$ begin update ustawienia set promien_km = 5; raise exception 'BŁĄD: za mały promień'; exception when check_violation then raise notice 'ok: zakres promienia'; end $$;
do $$ begin update ustawienia set min_dni = 6; raise exception 'BŁĄD: za dużo dni'; exception when check_violation then raise notice 'ok: zakres liczby dni'; end $$;
do $$ begin insert into ustawienia (user_id) values ('00000000-0000-0000-0000-000000000002'); raise exception 'BŁĄD: zapis na cudze konto'; exception when insufficient_privilege then raise notice 'ok: brak zapisu na cudze konto'; end $$;
do $$ begin insert into telefony values ('00000000-0000-0000-0000-000000000001', '48600000000'); raise exception 'BŁĄD: numer bez kodu'; exception when insufficient_privilege then raise notice 'ok: numeru nie da się wpisać bez kodu'; end $$;
do $$ begin perform 1 from kody; raise exception 'BŁĄD: kody widoczne'; exception when insufficient_privilege then raise notice 'ok: kody niewidoczne'; end $$;
do $$ begin perform potwierdz_kod('00000000-0000-0000-0000-000000000001', 'x'); raise exception 'BŁĄD: funkcja dostępna'; exception when insufficient_privilege then raise notice 'ok: funkcje tylko dla serwera'; end $$;
set role anon;
do $$ begin perform 1 from ustawienia; raise exception 'BŁĄD: anon czyta'; exception when insufficient_privilege then raise notice 'ok: niezalogowany nic nie widzi'; end $$;
