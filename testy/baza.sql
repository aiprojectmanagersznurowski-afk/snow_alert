\set ON_ERROR_STOP 1
\ir ../neon/schemat.sql
insert into konta (id, google, email) values ('00000000-0000-0000-0000-000000000001', 'a', 'a@example.com'), ('00000000-0000-0000-0000-000000000002', 'b', 'b@example.com');
\set a '\'00000000-0000-0000-0000-000000000001\''
\set b '\'00000000-0000-0000-0000-000000000002\''
create function sprawdz(ok boolean, co text) returns void language plpgsql as $$ begin if ok is not true then raise exception 'BŁĄD: %', co; end if; raise notice 'ok: %', co; end $$;
select sprawdz(zamow_kod(:a, '48601234567', 'x') = 'ok', 'pierwszy kod');
select sprawdz(zamow_kod(:a, '48601234567', 'x') = 'czekaj', 'odstęp 60 s');
select sprawdz(not potwierdz_kod(:a, 'zly', 'pl'), 'zły kod odrzucony');
select sprawdz(not potwierdz_kod(:b, 'x', 'pl'), 'kod innego konta odrzucony');
select sprawdz(potwierdz_kod(:a, 'x', 'pl'), 'dobry kod przyjęty');
select sprawdz(not potwierdz_kod(:a, 'x', 'pl'), 'kod działa tylko raz');
select sprawdz((select sms from ustawienia where user_id = :a), 'potwierdzenie numeru włącza alerty');
update kody set utworzono = now() - interval '11 minutes', uzyty = false, proby = 0;
select sprawdz(not potwierdz_kod(:a, 'x', 'pl'), 'kod wygasa');
update kody set utworzono = now() - interval '2 minutes', proby = 5;
select sprawdz(not potwierdz_kod(:a, 'x', 'pl'), 'pięć prób');
select sprawdz(zamow_kod(:b, '48601234567', 'y') = 'ok' and potwierdz_kod(:b, 'y', 'pl'), 'przejęcie numeru po potwierdzeniu');
select sprawdz((select count(*) = 1 from telefony) and (select not sms from ustawienia where user_id = :a), 'stare konto traci numer i alerty');
update kody set utworzono = now() - interval '2 minutes';
select zamow_kod(:b, '48601234567', 'z'); update kody set utworzono = now() - interval '2 minutes';
select sprawdz(zamow_kod(:b, '48601234567', 'z') = 'limit', 'limit trzech kodów');
delete from konta where id = :b;
select sprawdz((select count(*) = 3 from kody) and (select count(*) = 0 from telefony), 'usunięcie konta kasuje numer, a limity zostają');
update ustawienia set sms = true, miejsce = 'Kraków', lat = 50.06, lon = 19.94, promien_km = 300, min_dni = 3;
select sprawdz((select promien_km = 300 and min_dni = 3 from ustawienia), 'własne ustawienia do zmiany');
do $$ begin update ustawienia set lat = null; raise exception 'BŁĄD: miejsce bez współrzędnych'; exception when check_violation then raise notice 'ok: miejsce tylko ze współrzędnymi'; end $$;
do $$ begin update ustawienia set miejsce = null, lat = null, lon = null; raise exception 'BŁĄD: promień bez miejsca'; exception when check_violation then raise notice 'ok: promień tylko z miejscem'; end $$;
do $$ begin update ustawienia set promien_km = 5; raise exception 'BŁĄD: za mały promień'; exception when check_violation then raise notice 'ok: zakres promienia'; end $$;
do $$ begin update ustawienia set min_dni = 6; raise exception 'BŁĄD: za dużo dni'; exception when check_violation then raise notice 'ok: zakres liczby dni'; end $$;
