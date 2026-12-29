-- Codziennie o 17:30 czasu polskiego baza wywołuje funkcję "wyslij".
-- Hasło do wywołania powstaje w Vault i nigdy nie opuszcza projektu.
-- Przed uruchomieniem ustaw adres projektu: select vault.create_secret('https://REF.supabase.co', 'adres_projektu');
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'haslo_wysylki');

create function public.sprawdz_haslo_wysylki(p_haslo text) returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'haslo_wysylki' and decrypted_secret = p_haslo);
$$;
revoke execute on function public.sprawdz_haslo_wysylki(text) from public, anon, authenticated;
grant execute on function public.sprawdz_haslo_wysylki(text) to service_role;

select cron.schedule('alerty-sms', '30 15,16 * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'adres_projektu') || '/functions/v1/wyslij',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-haslo', (select decrypted_secret from vault.decrypted_secrets where name = 'haslo_wysylki')),
    body := '{}'::jsonb, timeout_milliseconds := 60000)
  where extract(hour from now() at time zone 'Europe/Warsaw') = 17;
$$);

select cron.schedule('czyszczenie', '10 3 * * *', $$
  delete from public.kody where utworzono < now() - interval '2 days';
  delete from public.wyslane where dzien < current_date - 30;
$$);
