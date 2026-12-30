-- Müşteri tarafı: kuaför listesi, kendi randevuları, dükkan sayfası ek bilgileri.

-- Listede dükkan başına o hizmetin fiyatı ve ilk boş saatleri. Saat hesabı private.slots'tadır.
create function public.browse_shops(p_audience public.audience, p_country text, p_region text,
  p_district text default null, p_code text default null, p_day date default null,
  p_query text default null)
returns table (id uuid, slug text, name text, district text, address text, staff_count int,
  score numeric, votes int, price numeric, minutes int, day date, times text[])
language sql stable security definer set search_path = '' as $$
  with found as (
    select s.*, sv.id as service_id, sv.price as service_price, sv.minutes as service_minutes,
      coalesce(p_day, (now() at time zone s.timezone)::date) as the_day
    from public.shops s
    left join public.services sv on sv.shop_id = s.id and sv.active and sv.code = p_code
      and sv.audience = p_audience and exists (select 1 from private.able_staff(s.id, sv.id))
    where s.published and s.active_until > now() and s.country = upper(p_country)
      and (s.kind = 'both' or s.kind::text = p_audience::text)
      and s.region = p_region and (p_district is null or s.district = p_district)
      and (p_code is null or sv.id is not null)
      and (coalesce(trim(p_query), '') = ''
           or position(private.make_slug(p_query) in private.make_slug(s.name)) > 0)
    order by s.name limit 40
  )
  select f.id, f.slug, f.name, f.district, f.address,
    (select count(*)::int from public.staff t where t.shop_id = f.id and t.active),
    p.score, case when p.score is not null then p.votes end,
    f.service_price, f.service_minutes, f.the_day,
    w.times
  from found f cross join lateral private.shop_score(f.id) p
  cross join lateral (select coalesce(array_agg(x.t order by x.starts_at), '{}') as times from (
      select distinct z.starts_at, to_char(z.starts_at at time zone f.timezone, 'HH24:MI') as t
      from private.slots(f.id, f.service_id, f.the_day, null, now()) z
      order by z.starts_at limit 3) x) w
  order by w.times = '{}', w.times, f.name;
$$;

-- Müşterinin kendi randevuları, en yakını üstte. Dükkanın adresi ve telefonu da gelir.
create function public.my_appointments(p_id uuid default null)
returns table (id uuid, status public.appointment_status, shop_name text, slug text, country text,
  region text, district text, address text, phone text, timezone text, staff_name text,
  service_code text, service_name text, price numeric, local_day date, starts text, minutes int,
  respond_by timestamptz, cancel_by timestamptz, can_cancel boolean, can_rate boolean)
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
      and not exists (select 1 from public.ratings r where r.appointment_id = a.id)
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
    'district', s.district, 'address', s.address, 'phone', s.phone, 'timezone', s.timezone,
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

revoke all on function public.my_appointments(uuid),
  public.browse_shops(public.audience, text, text, text, text, date, text) from public, anon, authenticated;
grant execute on function public.my_appointments(uuid) to authenticated;
grant execute on function public.browse_shops(public.audience, text, text, text, text, date, text)
  to anon, authenticated;
