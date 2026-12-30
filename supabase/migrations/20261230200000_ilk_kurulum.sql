-- İlk kurulum: 5 adım. İlk 4 adım bitmeden dükkan müşteriye görünmez, bunu tablo kuralı korur.
alter table public.shops
  add column setup_step smallint not null default 0 check (setup_step between 0 and 5),
  add column lat double precision check (lat between -90 and 90),
  add column lng double precision check (lng between -180 and 180),
  add constraint shops_location check ((lat is null) = (lng is null));
update public.shops set setup_step = 5;
alter table public.shops alter column published set default false,
  add constraint shops_ready check (not published or setup_step >= 4);
-- setup_step istemciden yazılamaz, yalnız aşağıdaki fonksiyonla ilerler
grant update (lat, lng) on public.shops to authenticated;

-- 1 hizmetler, 2 saatler, 3 çalışanlar, 4 adres ve telefon, 5 karekod
create function public.complete_setup_step(p_shop uuid, p_step int) returns int
language plpgsql security definer set search_path = '' as $$
declare v public.shops;
begin
  select * into v from public.shops where id = p_shop and owner_id = auth.uid() for update;
  if not found then raise exception 'not_allowed'; end if;
  if p_step is null or p_step not between 1 and 5 or p_step > v.setup_step + 1 then
    raise exception 'setup_incomplete';
  end if;
  if p_step >= 4 and (
    coalesce(trim(v.address), '') = '' or coalesce(trim(v.phone), '') = ''
    or not exists (select 1 from public.work_hours where shop_id = p_shop)
    or not exists (select 1 from public.services s
                   where s.shop_id = p_shop and s.active
                     and exists (select 1 from private.able_staff(p_shop, s.id)))
  ) then raise exception 'setup_incomplete'; end if;
  update public.shops set setup_step = greatest(setup_step, p_step),
    -- yayına yalnız 4. adım ilk kez bitince çıkar; sahibi sonradan kapattıysa yeniden açılmaz
    published = published or (p_step = 4 and v.setup_step < 4)
  where id = p_shop returning * into v;
  return v.setup_step;
end $$;
revoke all on function public.complete_setup_step(uuid, int) from public, anon, authenticated;
grant execute on function public.complete_setup_step(uuid, int) to authenticated;

-- Yol tarifi dükkanın kapısına gitsin diye konum da gelir. Gerisi önceki sürümle aynıdır.
drop function public.my_appointments(uuid);
create function public.my_appointments(p_id uuid default null)
returns table (id uuid, status public.appointment_status, shop_name text, slug text, country text,
  region text, district text, address text, phone text, timezone text, staff_name text,
  service_code text, service_name text, price numeric, local_day date, starts text, minutes int,
  respond_by timestamptz, cancel_by timestamptz, can_cancel boolean, can_rate boolean,
  lat double precision, lng double precision)
language sql stable security definer set search_path = '' as $$
  select a.id, x.status, s.name, s.slug, s.country, s.region, s.district, s.address, s.phone,
    s.timezone, st.name, a.service_code, a.service_name, a.price,
    (lower(a.during) at time zone s.timezone)::date,
    to_char(lower(a.during) at time zone s.timezone, 'HH24:MI'),
    (extract(epoch from upper(a.during) - lower(a.during)) / 60)::int, a.respond_by,
    lower(a.during) - make_interval(mins => s.cancel_minutes),
    lower(a.during) > now() and (x.status = 'pending' or (x.status = 'approved'
      and lower(a.during) >= now() + make_interval(mins => s.cancel_minutes))),
    x.status = 'done' and upper(a.during) >= now() - interval '30 days'
      and not private.is_member(s.id)
      and not exists (select 1 from public.ratings r where r.appointment_id = a.id),
    s.lat, s.lng
  from public.appointments a
  join public.customers c on c.id = a.customer_id and c.user_id = auth.uid()
  join public.shops s on s.id = a.shop_id
  join public.staff st on st.id = a.staff_id
  cross join lateral (select case
    when a.status = 'pending' and a.respond_by <= now() then 'expired'
    when a.status = 'approved' and upper(a.during) <= now() then 'done'
    else a.status end as status) x
  where p_id is null or a.id = p_id
  order by lower(a.during) <= now(), abs(extract(epoch from lower(a.during) - now()))
  limit 50;
$$;

create or replace function public.shop_page(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', s.id, 'slug', s.slug, 'name', s.name, 'kind', s.kind, 'country', s.country, 'region', s.region,
    'district', s.district, 'address', s.address, 'phone', s.phone,
    'lat', s.lat, 'lng', s.lng, 'timezone', s.timezone,
    'staff_choice', s.staff_choice, 'max_days_ahead', s.max_days_ahead,
    'score', p.score, 'votes', case when p.score is not null then p.votes end,
    'staff', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name)
                order by t.sort, t.created_at), '[]') from public.staff t
              where t.shop_id = s.id and t.active),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'code', v.code,
                'custom_name', v.custom_name, 'audience', v.audience, 'minutes', v.minutes,
                'price', v.price,
                'staff', (select coalesce(jsonb_agg(a.staff_id), '[]')
                          from private.able_staff(s.id, v.id) a)) order by v.audience, v.sort), '[]')
                 from public.services v where v.shop_id = s.id and v.active
                   and exists (select 1 from private.able_staff(s.id, v.id))))
  from public.shops s cross join lateral private.shop_score(s.id) p
  where s.slug = p_slug and s.published and s.active_until > now();
$$;

revoke all on function public.my_appointments(uuid) from public, anon, authenticated;
grant execute on function public.my_appointments(uuid) to authenticated;
