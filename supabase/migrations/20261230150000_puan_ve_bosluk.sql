-- Yıldız puanı (yorum ve fotoğraf yok) ve kuaförün günündeki boş aralıklar.

create table public.ratings (
  appointment_id uuid primary key references public.appointments (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete cascade,
  staff_id uuid not null,
  shop_stars int not null check (shop_stars between 1 and 5),
  staff_stars int not null check (staff_stars between 1 and 5),
  created_at timestamptz not null default now(),
  foreign key (shop_id, staff_id) references public.staff (shop_id, id) on delete cascade
);
create index ratings_shop on public.ratings (shop_id, staff_id);
-- Tek tek puanı kimse okuyamaz, politika bilerek yok: yalnız aşağıdaki ortalamalar görünür
alter table public.ratings enable row level security;
revoke all on public.ratings from anon, authenticated;

-- Bu sayıdan az değerlendirmede ortalama gösterilmez
create function private.min_votes() returns int
language sql immutable set search_path = '' as $$ select 10 $$;

create function private.shop_score(p_shop uuid) returns table (score numeric, votes int)
language sql stable security definer set search_path = '' as $$
  select case when count(*) >= private.min_votes() then round(avg(r.shop_stars), 1) end, count(*)::int
  from public.ratings r where r.shop_id = p_shop;
$$;

-- Yalnız biten randevunun müşterisi, randevu başına bir kez, 30 gün içinde
create function public.rate_appointment(p_id uuid, p_shop int, p_staff int) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.appointments;
begin
  select * into a from public.appointments where id = p_id;
  if a.id is null or not private.is_customer_self(a.customer_id) then raise exception 'not_found'; end if;
  -- dükkan sahibi ve çalışan kendi dükkanına puan veremez
  if private.is_member(a.shop_id) then raise exception 'cannot_rate'; end if;
  if not (a.status = 'done' or (a.status = 'approved' and upper(a.during) <= now()))
     or upper(a.during) < now() - interval '30 days'
     or p_shop is null or p_staff is null
     or p_shop not between 1 and 5 or p_staff not between 1 and 5 then
    raise exception 'cannot_rate';
  end if;
  insert into public.ratings (appointment_id, shop_id, staff_id, shop_stars, staff_stars)
  values (a.id, a.shop_id, a.staff_id, p_shop, p_staff);
exception when unique_violation then raise exception 'already_rated';
end $$;

-- staff_id boş satır dükkanın kendisidir. Çalışan yalnız kendi puanını görür.
create function public.scores(p_shop uuid) returns table (staff_id uuid, score numeric, votes int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_shop) then raise exception 'not_found'; end if;
  return query
  select null::uuid, s.score, s.votes from private.shop_score(p_shop) s
  union all
  select st.id, case when count(r.*) >= private.min_votes() then round(avg(r.staff_stars), 1) end,
         count(r.*)::int
  from public.staff st left join public.ratings r on r.staff_id = st.id
  where st.shop_id = p_shop and (private.is_owner(p_shop) or private.is_staff_self(st.id))
  group by st.id;
end $$;

-- Günün kalan boş aralıkları. staff_id boş satırlar: en az bir çalışanın boş olduğu aralık.
create function public.free_ranges(p_shop uuid, p_day date)
returns table (staff_id uuid, starts text, ends text, minutes int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_shop) then raise exception 'not_found'; end if;
  return query
  with per as (
    select st.id, private.work_ranges(st.id, p_day)
      * tstzmultirange(tstzrange(to_timestamp(ceil(extract(epoch from now()) / 300) * 300), null))
      - coalesce((select range_agg(a.during) from public.appointments a
                  where a.staff_id = st.id and (a.status in ('approved', 'done', 'no_show')
                    or (a.status = 'pending' and a.respond_by > now()))), '{}'::tstzmultirange) as r
    from public.staff st
    where st.shop_id = p_shop and st.active
      and (private.is_owner(p_shop) or private.is_staff_self(st.id))
  ), parts as (
    select per.id, u from per, unnest(per.r) u
  ), merged as (
    select null::uuid as id, u from (select range_agg(parts.u) as r from parts) x, unnest(x.r) u
  ), every_row as (select * from parts union all select * from merged)
  select e.id, to_char(lower(e.u) at time zone sh.timezone, 'HH24:MI'),
         to_char(upper(e.u) at time zone sh.timezone, 'HH24:MI'),
         (extract(epoch from upper(e.u) - lower(e.u)) / 60)::int
  from every_row e join public.shops sh on sh.id = p_shop
  where upper(e.u) - lower(e.u) >= interval '10 minutes'
  order by lower(e.u);
end $$;

-- Müşterinin gördüğü sayfaya dükkan puanı eklendi, çalışan puanı bilerek yok
create or replace function public.shop_page(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', s.id, 'slug', s.slug, 'name', s.name, 'kind', s.kind, 'region', s.region,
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

revoke all on function private.min_votes(), private.shop_score(uuid),
  public.rate_appointment(uuid, int, int), public.scores(uuid), public.free_ranges(uuid, date)
  from public, anon, authenticated;
grant execute on function public.rate_appointment(uuid, int, int), public.scores(uuid),
  public.free_ranges(uuid, date) to authenticated;
