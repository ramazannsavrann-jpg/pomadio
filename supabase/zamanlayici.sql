-- Gerçek Supabase projesinde bir kez çalıştırılır (migration değildir: düz PostgreSQL'de pg_cron ve pg_net yok).
-- Önce iki gizli değer kasaya yazılır, bu dosyaya yazılmaz (depo herkese açık):
--   select vault.create_secret('https://PROJE.supabase.co/functions/v1/push', 'push_url');
--   select vault.create_secret('UZUN-RASTGELE-ANAHTAR', 'push_key');  -- işlevdeki PUSH_KEY ile aynı
create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function private.push_poke() returns void
language sql security definer set search_path = '' as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'push_url'),
    headers := jsonb_build_object('content-type', 'application/json', 'x-push-key',
      (select decrypted_secret from vault.decrypted_secrets where name = 'push_key')),
    body := '{}'::jsonb);
$$;
revoke all on function private.push_poke() from public;

select cron.schedule('pomadio-bildirim', '* * * * *',
  $$ select private.push_tick(); select private.push_poke(); $$);
