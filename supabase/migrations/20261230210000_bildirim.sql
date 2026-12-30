-- Bildirimler. Olay olunca ya da vakti gelince sıraya (push_queue) yazılır; metni ve gönderimi
-- supabase/functions/push yapar. Sıra istemciye kapalıdır.

create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null unique check (token ~ '^Expo(nent)?PushToken\[[^\]]{1,200}\]$'),
  platform text not null check (platform in ('ios', 'android', 'web')),
  lang text not null default 'tr' check (lang in ('tr', 'en', 'ar', 'de', 'es', 'pt', 'fr')),
  -- dükkan
  on_request boolean not null default true,
  on_expiring boolean not null default true,
  on_cancel boolean not null default true,
  -- müşteri
  on_reply boolean not null default true,
  on_change boolean not null default true,
  remind_minutes int not null default 60 check (remind_minutes in (0, 30, 60)),
  seen_at timestamptz not null default now()
);
create index push_devices_user on public.push_devices (user_id);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;
grant select, delete, update (on_request, on_expiring, on_cancel, on_reply, on_change, remind_minutes)
  on public.push_devices to authenticated;
create policy device_self on public.push_devices for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Telefon el değiştirir ya da başka hesapla girilirse kayıt yeni hesaba geçer, ayarlar baştan başlar.
create function public.register_device(p_token text, p_platform text, p_lang text default 'tr')
returns public.push_devices
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v public.push_devices;
begin
  if v_user is null then raise exception 'login_required'; end if;
  delete from public.push_devices where token = p_token and user_id <> v_user;
  insert into public.push_devices as d (user_id, token, platform, lang)
  values (v_user, p_token, p_platform, p_lang)
  on conflict (token) do update set lang = excluded.lang, platform = excluded.platform, seen_at = now()
  returning d.* into v;
  -- bir hesapta en çok 10 telefon
  delete from public.push_devices where user_id = v_user and id in (
    select id from public.push_devices where user_id = v_user order by seen_at desc, id = v.id desc offset 10);
  return v;
end $$;
revoke all on function public.register_device(text, text, text) from public, anon, authenticated;
grant execute on function public.register_device(text, text, text) to authenticated;

create table private.push_queue (
  id bigint generated always as identity primary key,
  device_id uuid not null references public.push_devices (id) on delete cascade,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  kind text not null check (kind in ('request', 'booking', 'expiring', 'left',
                                     'approved', 'rejected', 'expired', 'cancelled', 'reminder')),
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  tries int not null default 0,
  sent_at timestamptz,
  unique (device_id, appointment_id, kind) -- aynı haber aynı telefona iki kez gitmez
);
create index push_queue_waiting on private.push_queue (created_at) where sent_at is null;

-- Sıraya yazınca göndereni uyandırır. Gerçek sunucuda supabase/zamanlayici.sql bunun yerine geçer.
create function private.push_poke() returns void language sql as $$ select $$;

-- Dükkana giden haber sahibine ve randevunun çalışanına gider. Olayı yapanın kendisine haber gitmez.
create function private.push_add(p_appointment uuid, p_kind text) returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  insert into private.push_queue (device_id, appointment_id, kind)
  select d.id, a.id, p_kind
  from public.appointments a
  join public.shops s on s.id = a.shop_id
  join public.staff st on st.id = a.staff_id
  join public.customers c on c.id = a.customer_id
  join public.push_devices d on case
    when p_kind in ('request', 'booking', 'expiring', 'left')
      then d.user_id = s.owner_id or (st.active and d.user_id = st.user_id)
    else d.user_id = c.user_id end
  where a.id = p_appointment and d.user_id is distinct from auth.uid()
    and case p_kind when 'request' then d.on_request when 'booking' then d.on_request
      when 'expiring' then d.on_expiring when 'left' then d.on_cancel
      when 'cancelled' then d.on_change when 'reminder' then d.remind_minutes > 0
      else d.on_reply end
  on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

create function private.push_on_status() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_kind text; v_by_customer boolean;
begin
  if tg_op = 'INSERT' then
    if new.source <> 'app' then return null; end if;
    v_kind := case new.status when 'pending' then 'request' when 'approved' then 'booking' end;
  elsif new.status is distinct from old.status then
    if old.status = 'pending' and new.status in ('approved', 'rejected', 'expired') then
      v_kind := new.status::text;
    elsif new.status = 'cancelled' then
      v_by_customer := exists (select 1 from public.customers
                               where id = new.customer_id and user_id = auth.uid());
      -- onaylanmamış isteğini geri çeken müşteri için kuaföre ayrıca haber gitmez
      v_kind := case when not v_by_customer then 'cancelled' when old.status = 'approved' then 'left' end;
    end if;
  end if;
  if v_kind is not null and private.push_add(new.id, v_kind) > 0 then
    perform private.push_poke();
  end if;
  return null;
end $$;
create trigger appointments_push after insert or update of status on public.appointments
  for each row execute function private.push_on_status();

-- Dakikada bir çalışır: süresi dolanı kapatır, vakti gelen haberleri sıraya yazar.
create function private.push_tick() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.sweep();
  perform private.push_add(id, 'expiring') from public.appointments
    where status = 'pending' and respond_by > now() and respond_by <= now() + interval '5 minutes'
      and respond_by > created_at + interval '10 minutes'; -- kısa süreli istekte ilk haber yeter
  insert into private.push_queue (device_id, appointment_id, kind)
  select d.id, a.id, 'reminder'
  from public.appointments a
  join public.customers c on c.id = a.customer_id
  join public.push_devices d on d.user_id = c.user_id and d.remind_minutes > 0
  cross join lateral (select lower(a.during) - make_interval(mins => d.remind_minutes) as due) x
  where a.status = 'approved' and lower(a.during) between now() and now() + interval '60 minutes'
    -- "1 saat sonra" yazısı doğru kalsın: geç kalan hatırlatma gönderilmez
    and x.due <= now() and x.due > now() - interval '10 minutes'
    -- hatırlatma vaktinden sonra onaylandıysa onay haberi yeni gitmiştir
    and not exists (select 1 from public.appointment_events e
                    where e.appointment_id = a.id and e.status = 'approved' and e.created_at > x.due)
  on conflict do nothing;
  delete from private.push_queue where created_at < now() - interval '30 days';
end $$;

-- Gönderen (service_role) sıradakileri alır. O arada değişen randevunun eski haberi elenir.
create function public.push_claim(p_limit int default 100)
returns table (id bigint, token text, lang text, kind text, appointment_id uuid, shop_name text,
  address text, staff_name text, customer_name text, service_code text, service_name text,
  local_day date, today date, starts text, answer_until text, seconds_left int, remind_minutes int)
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.push_queue q using public.appointments a
  where a.id = q.appointment_id and q.sent_at is null and (
    q.created_at < now() - interval '30 minutes' or q.tries >= 3
    or (q.kind in ('request', 'expiring') and (a.status <> 'pending' or a.respond_by <= now()))
    or (q.kind in ('booking', 'approved', 'reminder') and a.status <> 'approved'));
  return query
  with mine as (
    select q.id from private.push_queue q
    where q.sent_at is null and (q.claimed_at is null or q.claimed_at < now() - interval '2 minutes')
    order by q.id limit least(greatest(p_limit, 1), 100) for update skip locked
  ), taken as (
    update private.push_queue q set claimed_at = now(), tries = q.tries + 1
    from mine where q.id = mine.id returning q.*
  )
  select k.id, d.token, d.lang, k.kind, a.id, s.name, s.address, st.name, a.customer_name,
    a.service_code, a.service_name, (lower(a.during) at time zone s.timezone)::date,
    (now() at time zone s.timezone)::date, to_char(lower(a.during) at time zone s.timezone, 'HH24:MI'),
    to_char(a.respond_by at time zone s.timezone, 'HH24:MI'),
    greatest(0, extract(epoch from
      case when k.kind in ('request', 'expiring') then a.respond_by else lower(a.during) end - now()))::int,
    d.remind_minutes
  from taken k join public.push_devices d on d.id = k.device_id
  join public.appointments a on a.id = k.appointment_id
  join public.shops s on s.id = a.shop_id join public.staff st on st.id = a.staff_id
  order by k.id;
end $$;
-- p_sent gitti, p_gone: uygulama silinmiş, telefon kaydı da silinir. Kalanlar yeniden denenir.
create function public.push_done(p_sent bigint[], p_gone bigint[] default '{}') returns void
language sql security definer set search_path = '' as $$
  update private.push_queue set sent_at = now() where id = any (p_sent);
  delete from public.push_devices where id in
    (select device_id from private.push_queue where id = any (p_gone));
$$;
revoke all on function public.push_claim(int), public.push_done(bigint[], bigint[])
  from public, anon, authenticated;
grant execute on function public.push_claim(int), public.push_done(bigint[], bigint[]) to service_role;
revoke all on function private.push_poke(), private.push_add(uuid, text), private.push_on_status(),
  private.push_tick() from public;
