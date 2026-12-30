-- Randevu motoru: boş saat hesabı, istek, onay, iptal, elle ekleme, gelmeyenler.

-- Çalışanın bir gündeki açık saatleri (mola ve izin düşülmüş, randevular düşülmemiş)
create function private.work_ranges(p_staff uuid, p_day date) returns tstzmultirange
language sql stable security definer set search_path = '' as $$
  with s as (
    select st.id, st.shop_id, case when st.custom_hours then st.id end as src, sh.timezone as tz
    from public.staff st join public.shops sh on sh.id = st.shop_id
    where st.id = p_staff
  ), open_hours as (
    select range_agg(tstzrange(
      (p_day + h.opens) at time zone s.tz,
      (p_day + case when h.closes <= h.opens then 1 else 0 end + h.closes) at time zone s.tz)) as r
    from s join public.work_hours h
      on h.shop_id = s.shop_id and h.staff_id is not distinct from s.src
     and h.weekday = extract(isodow from p_day)
  ), pauses as (
    -- gece yarısını geçen günlerde ertesi günün molası da düşülür
    select range_agg(tstzrange((d.day + b.starts) at time zone s.tz,
                               (d.day + b.ends) at time zone s.tz)) as r
    from s join public.breaks b
      on b.shop_id = s.shop_id and b.staff_id is not distinct from s.src
     and (b.weekday is null or b.weekday = extract(isodow from p_day))
    cross join (values (p_day), (p_day + 1)) as d (day)
  ), away as (
    select range_agg(t.during) as r
    from s join public.time_off t
      on t.shop_id = s.shop_id and (t.staff_id is null or t.staff_id = s.id)
     and t.during && tstzrange(p_day::timestamp at time zone s.tz,
                               (p_day + 2)::timestamp at time zone s.tz)
  )
  select coalesce(open_hours.r, '{}'::tstzmultirange)
       - coalesce(pauses.r, '{}'::tstzmultirange)
       - coalesce(away.r, '{}'::tstzmultirange)
  from open_hours, pauses, away;
$$;

-- Bu hizmeti yapabilen etkin çalışanlar ve süreleri
create function private.able_staff(p_shop uuid, p_service uuid)
returns table (staff_id uuid, minutes int)
language sql stable security definer set search_path = '' as $$
  select st.id, coalesce(m.minutes, sv.minutes)
  from public.services sv
  join public.staff st on st.shop_id = sv.shop_id and st.active
  left join public.staff_minutes m on m.service_id = sv.id and m.staff_id = st.id
  where sv.id = p_service and sv.shop_id = p_shop and sv.active
    and (st.all_services or exists (
      select 1 from public.staff_services x where x.service_id = sv.id and x.staff_id = st.id));
$$;

-- p_now testlerde saati sabitlemek içindir
create function private.slots(p_shop uuid, p_service uuid, p_day date, p_staff uuid,
                              p_now timestamptz)
returns table (starts_at timestamptz, staff_id uuid, minutes int)
language sql stable security definer set search_path = '' as $$
  with shop as (
    select sh.*, (p_now at time zone sh.timezone)::date as today,
      -- en erken başlangıç 5 dakikanın katına yuvarlanır
      to_timestamp(ceil(extract(epoch from p_now + make_interval(mins => sh.min_lead_minutes))
        / 300) * 300) as earliest
    from public.shops sh
    where sh.id = p_shop and sh.published and sh.active_until > p_now
  ), gaps as (
    select a.staff_id, a.minutes, g
    from shop
    cross join private.able_staff(p_shop, p_service) a
    cross join lateral unnest(
      private.work_ranges(a.staff_id, p_day)
      * tstzmultirange(tstzrange(shop.earliest, null))
      - coalesce((
          select range_agg(ap.during) from public.appointments ap
          where ap.staff_id = a.staff_id
            and (ap.status = 'approved' or (ap.status = 'pending' and ap.respond_by > p_now))
        ), '{}'::tstzmultirange)) as g
    -- dün başlayıp gece yarısını geçen mesai için bir gün öncesi de geçerlidir
    where p_day between shop.today - 1 and shop.today + shop.max_days_ahead
      and (p_staff is null or a.staff_id = p_staff)
  )
  select t, gaps.staff_id, gaps.minutes
  from gaps
  cross join lateral generate_series(lower(g), upper(g) - make_interval(mins => gaps.minutes),
                                     make_interval(mins => gaps.minutes)) as t
  order by 1, 2;
$$;

create function public.free_slots(p_shop uuid, p_service uuid, p_day date, p_staff uuid default null)
returns table (starts_at timestamptz, staff_id uuid, minutes int, local_time text)
language sql stable security definer set search_path = '' as $$
  select s.*, to_char(s.starts_at at time zone sh.timezone, 'HH24:MI')
  from public.shops sh
  cross join lateral private.slots(sh.id, p_service, p_day, p_staff, now()) s
  where sh.id = p_shop;
$$;

-- Yanıt süresi: dükkan açıksa response_minutes, kapalıysa açılıştan 1 saat sonrası;
-- her durumda randevudan 30 dakika önce biter, en az 5 dakika verilir.
create function private.respond_deadline(p_staff uuid, p_starts timestamptz, p_now timestamptz)
returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare
  v_tz text; v_minutes int; v_today date; v_open timestamptz; v_deadline timestamptz;
begin
  select sh.timezone, sh.response_minutes into v_tz, v_minutes
  from public.staff st join public.shops sh on sh.id = st.shop_id where st.id = p_staff;
  v_today := (p_now at time zone v_tz)::date;
  if private.work_ranges(p_staff, v_today) @> p_now
     or private.work_ranges(p_staff, v_today - 1) @> p_now then
    v_deadline := p_now + make_interval(mins => v_minutes);
  else
    select min(lower(r)) into v_open
    from generate_series(0, 60) as i,
         unnest(private.work_ranges(p_staff, v_today + i)) as r
    where lower(r) > p_now;
    v_deadline := coalesce(v_open, p_starts) + interval '1 hour';
  end if;
  return greatest(least(v_deadline, p_starts - interval '30 minutes'), p_now + interval '5 minutes');
end $$;

-- Süresi dolan istekleri kapatır, geçmiş onaylı randevuları "geldi" yapar.
create function private.sweep(p_shop uuid default null) returns void
language sql security definer set search_path = '' as $$
  update public.appointments set status = 'expired'
  where status = 'pending' and respond_by <= now() and (p_shop is null or shop_id = p_shop);
  update public.appointments set status = 'done'
  where status = 'approved' and upper(during) <= now() and (p_shop is null or shop_id = p_shop);
$$;

create function public.request_appointment(p_shop uuid, p_service uuid, p_starts timestamptz,
  p_staff uuid default null, p_reminder int default 60, p_message_ok boolean default false)
returns public.appointments
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_shop public.shops; v_service public.services; v_customer public.customers;
  v_profile public.profiles; v_row public.appointments; v_day date; v_pick record;
begin
  if v_user is null then raise exception 'login_required'; end if;
  -- aynı kişinin eş zamanlı istekleri sıraya girer, 2 istek sınırı aşılamaz
  perform pg_advisory_xact_lock(hashtextextended('request:' || v_user::text, 0));
  select * into v_shop from public.shops
    where id = p_shop and published and active_until > now();
  if not found then raise exception 'shop_closed'; end if;
  select * into v_service from public.services where id = p_service and shop_id = p_shop and active;
  if not found then raise exception 'service_not_found'; end if;
  if p_staff is not null and not v_shop.staff_choice then p_staff := null; end if;

  select * into v_profile from public.profiles where id = v_user;
  if trim(v_profile.full_name) = '' then raise exception 'name_required'; end if;

  perform private.sweep(p_shop);
  if (select count(*) from public.appointments a
      join public.customers c on c.id = a.customer_id
      where c.user_id = v_user and a.status = 'pending' and a.respond_by > now()) >= 2 then
    raise exception 'too_many_pending';
  end if;

  insert into public.customers as c (shop_id, user_id, name, phone, message_ok)
  values (p_shop, v_user, v_profile.full_name, v_profile.phone, p_message_ok)
  on conflict (shop_id, user_id) do update
    set phone = excluded.phone, message_ok = excluded.message_ok
  returning c.* into v_customer;
  if v_customer.blocked then raise exception 'blocked'; end if;

  v_day := (p_starts at time zone v_shop.timezone)::date;
  -- "Fark etmez": o gün en az randevusu olan uygun çalışan önce denenir
  for v_pick in
    select s.staff_id, s.minutes
    from (select * from private.slots(p_shop, p_service, v_day, p_staff, now())
          union select * from private.slots(p_shop, p_service, v_day - 1, p_staff, now())) s
    where s.starts_at = p_starts
    order by (select count(*) from public.appointments a
              where a.staff_id = s.staff_id and a.status in ('pending', 'approved')
                and (lower(a.during) at time zone v_shop.timezone)::date = v_day), s.staff_id
  loop
    begin
      insert into public.appointments (shop_id, staff_id, service_id, customer_id, customer_name,
        service_code, service_name, price, during, status, source, any_staff, respond_by,
        reminder_minutes)
      values (p_shop, v_pick.staff_id, p_service, v_customer.id, v_customer.name,
        v_service.code, v_service.custom_name, v_service.price,
        tstzrange(p_starts, p_starts + make_interval(mins => v_pick.minutes)),
        case when v_shop.auto_approve then 'approved' else 'pending' end::public.appointment_status,
        'app', p_staff is null,
        private.respond_deadline(v_pick.staff_id, p_starts, now()), p_reminder)
      returning * into v_row;
      return v_row;
    exception when exclusion_violation then
      null; -- bu çalışan az önce doldu, sıradakine bak
    end;
  end loop;
  raise exception 'slot_taken';
end $$;

create function public.decide_appointment(p_id uuid, p_approve boolean)
returns public.appointments
language plpgsql security definer set search_path = '' as $$
declare v_row public.appointments;
begin
  select * into v_row from public.appointments where id = p_id for update;
  if not found or not (private.is_owner(v_row.shop_id) or private.is_staff_self(v_row.staff_id)) then
    raise exception 'not_found';
  end if;
  if v_row.status <> 'pending' then raise exception 'already_decided'; end if;
  if v_row.respond_by <= now() then raise exception 'request_expired'; end if;
  update public.appointments
    set status = case when p_approve then 'approved' else 'rejected' end::public.appointment_status
    where id = p_id returning * into v_row;
  return v_row;
end $$;

create function public.cancel_appointment(p_id uuid) returns public.appointments
language plpgsql security definer set search_path = '' as $$
declare v_row public.appointments; v_shop_side boolean; v_limit int;
begin
  select * into v_row from public.appointments where id = p_id for update;
  v_shop_side := found and (private.is_owner(v_row.shop_id) or private.is_staff_self(v_row.staff_id));
  if v_row.id is null or not (v_shop_side or private.is_customer_self(v_row.customer_id)) then
    raise exception 'not_found';
  end if;
  if v_row.status not in ('pending', 'approved') or lower(v_row.during) <= now() then
    raise exception 'cannot_cancel';
  end if;
  if not v_shop_side and v_row.status = 'approved' then
    select cancel_minutes into v_limit from public.shops where id = v_row.shop_id;
    if lower(v_row.during) < now() + make_interval(mins => v_limit) then
      raise exception 'too_late_to_cancel';
    end if;
  end if;
  update public.appointments set status = 'cancelled' where id = p_id returning * into v_row;
  return v_row;
end $$;

-- Telefonla arayan veya kapıdan gelen müşteri. Çalışma saati dışına da yazılabilir.
-- p_local dükkanın yerel saatidir.
create function public.add_manual_appointment(p_staff uuid, p_service uuid, p_local timestamp,
  p_name text, p_phone text default null, p_minutes int default null)
returns public.appointments
language plpgsql security definer set search_path = '' as $$
declare
  v_shop uuid; v_service public.services; v_customer public.customers;
  v_row public.appointments; v_minutes int; v_phone text; v_starts timestamptz;
begin
  select st.shop_id, p_local at time zone sh.timezone into v_shop, v_starts
  from public.staff st join public.shops sh on sh.id = st.shop_id
  where st.id = p_staff and st.active;
  if v_shop is null or not (private.is_owner(v_shop) or private.is_staff_self(p_staff)) then
    raise exception 'not_found';
  end if;
  select * into v_service from public.services where id = p_service and shop_id = v_shop;
  if not found then raise exception 'service_not_found'; end if;
  v_minutes := coalesce(p_minutes,
    (select minutes from public.staff_minutes where service_id = p_service and staff_id = p_staff),
    v_service.minutes);
  if v_minutes not between 5 and 480 then raise exception 'invalid_minutes'; end if;
  v_phone := nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'), '');
  perform private.sweep(v_shop);

  if v_phone is not null then
    select * into v_customer from public.customers
      where shop_id = v_shop and regexp_replace(phone, '[^0-9+]', '', 'g') = v_phone
      order by created_at limit 1;
  end if;
  if v_customer.id is null then
    insert into public.customers (shop_id, name, phone) values (v_shop, trim(p_name), v_phone)
    returning * into v_customer;
  end if;

  begin
    insert into public.appointments (shop_id, staff_id, service_id, customer_id, customer_name,
      service_code, service_name, price, during, status, source)
    values (v_shop, p_staff, p_service, v_customer.id, trim(p_name), v_service.code,
      v_service.custom_name, v_service.price,
      tstzrange(v_starts, v_starts + make_interval(mins => v_minutes)), 'approved', 'manual')
    returning * into v_row;
  exception when exclusion_violation then raise exception 'slot_taken';
  end;
  return v_row;
end $$;

create function public.mark_no_show(p_id uuid, p_no_show boolean default true)
returns public.appointments
language plpgsql security definer set search_path = '' as $$
declare v_row public.appointments;
begin
  select * into v_row from public.appointments where id = p_id for update;
  if not found or not (private.is_owner(v_row.shop_id) or private.is_staff_self(v_row.staff_id)) then
    raise exception 'not_found';
  end if;
  if v_row.status not in ('approved', 'done', 'no_show') or lower(v_row.during) > now() then
    raise exception 'cannot_mark';
  end if;
  update public.appointments
    set status = case when p_no_show then 'no_show' else 'done' end::public.appointment_status
    where id = p_id returning * into v_row;
  return v_row;
end $$;

-- Uzun süredir gelmeyenler. Gelmediği randevu sayılmaz, ileri randevusu olan çıkmaz.
create function public.inactive_customers(p_shop uuid, p_days int default null)
returns table (customer_id uuid, name text, phone text, message_ok boolean,
               last_visit date, days_ago int, service_code text, service_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_owner(p_shop) then raise exception 'not_found'; end if;
  return query
  select c.id, c.name, c.phone, c.message_ok, v.day, (now() at time zone sh.timezone)::date - v.day,
         v.service_code, v.service_name
  from public.shops sh
  join public.customers c on c.shop_id = sh.id
  cross join lateral (
    select (lower(a.during) at time zone sh.timezone)::date as day, a.service_code, a.service_name
    from public.appointments a
    where a.customer_id = c.id
      and (a.status = 'done' or (a.status = 'approved' and upper(a.during) <= now()))
    order by lower(a.during) desc limit 1) v
  where sh.id = p_shop and not c.hidden_from_inactive and not c.blocked
    and (now() at time zone sh.timezone)::date - v.day >= coalesce(p_days, sh.inactive_days)
    and not exists (
      select 1 from public.appointments a where a.customer_id = c.id and upper(a.during) > now()
        and (a.status = 'approved' or (a.status = 'pending' and a.respond_by > now())))
  order by v.day;
end $$;

-- Dükkan açma ve arama ------------------------------------------------------

create function private.make_slug(p_name text) returns text
language sql immutable set search_path = '' as $$
  select trim(both '-' from left(regexp_replace(
    translate(lower(translate(p_name, 'İIÇĞÖŞÜ', 'iicgosu')),
              'ıçğöşüáàâãäéèêëíìîïóòôõúùûñß', 'icgosuaaaaaeeeeiiiioooouuuns'),
    '[^a-z0-9]+', '-', 'g'), 40));
$$;

create function public.create_shop(p_name text, p_kind public.shop_kind, p_country text,
  p_region text, p_district text, p_timezone text, p_staff_name text,
  p_codes text[] default null)
returns public.shops
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_shop public.shops; v_base text; v_slug text;
begin
  if v_user is null then raise exception 'login_required'; end if;
  -- şube desteği ikinci sürümde; şimdilik bir hesap bir dükkan
  perform pg_advisory_xact_lock(hashtextextended('shop:' || v_user::text, 0));
  if exists (select 1 from public.shops where owner_id = v_user) then
    raise exception 'shop_exists';
  end if;
  v_base := coalesce(nullif(private.make_slug(p_name), ''), 'salon');
  v_slug := v_base;
  while exists (select 1 from public.shops where slug = v_slug) loop
    v_slug := v_base || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
  end loop;
  -- 8. aşamada ücretsiz ay mağaza aboneliğinden gelecek; o zamana kadar 30 gün verilir
  insert into public.shops (owner_id, name, slug, kind, country, region, district, timezone, active_until)
  values (v_user, trim(p_name), v_slug, p_kind, upper(p_country), trim(p_region), trim(p_district),
          p_timezone, now() + interval '30 days')
  returning * into v_shop;
  insert into public.staff (shop_id, user_id, name) values (v_shop.id, v_user, trim(p_staff_name));
  insert into public.work_hours (shop_id, weekday, opens, closes)
    select v_shop.id, d, '09:00', '20:00' from generate_series(1, 6) as d;
  insert into public.breaks (shop_id, starts, ends) values (v_shop.id, '13:00', '14:00');
  insert into public.services (shop_id, code, audience, minutes, sort)
    select v_shop.id, c.code, c.audience, c.minutes, c.sort from public.service_catalog c
    where (p_kind = 'both' or c.audience::text = p_kind::text)
      and case when p_codes is null then c.common else c.code = any (p_codes) end;
  return v_shop;
end $$;

create function public.search_shops(p_audience public.audience, p_country text,
  p_region text default null, p_district text default null, p_query text default null)
returns table (id uuid, slug text, name text, kind public.shop_kind, region text, district text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.slug, s.name, s.kind, s.region, s.district
  from public.shops s
  where s.published and s.active_until > now()
    and s.country = upper(p_country)
    and (s.kind = 'both' or s.kind::text = p_audience::text)
    and (p_region is null or s.region = p_region)
    and (p_district is null or s.district = p_district)
    and (coalesce(trim(p_query), '') = ''
         or position(private.make_slug(p_query) in private.make_slug(s.name)) > 0)
  order by s.name limit 50;
$$;

-- Müşterinin gördüğü dükkan sayfası: kişisel bilgi ve abonelik bilgisi içermez
create function public.shop_page(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', s.id, 'slug', s.slug, 'name', s.name, 'kind', s.kind, 'region', s.region,
    'district', s.district, 'address', s.address, 'phone', s.phone, 'timezone', s.timezone,
    'staff_choice', s.staff_choice, 'max_days_ahead', s.max_days_ahead,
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
  from public.shops s where s.slug = p_slug and s.published and s.active_until > now();
$$;

-- Kuaför ekranları ----------------------------------------------------------

-- p_day boşsa yanıt bekleyen bütün istekler, doluysa o günün randevuları.
-- Çalışan yalnız kendininkini görür, müşteri telefonunu yalnız dükkan sahibi görür.
create function public.agenda(p_shop uuid, p_day date default null)
returns table (id uuid, status public.appointment_status, source public.appointment_source,
  staff_id uuid, staff_name text, customer_id uuid, customer_name text, customer_phone text,
  service_code text, service_name text, local_day date, starts text, ends text,
  minutes int, respond_by timestamptz, started boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_owner boolean := private.is_owner(p_shop);
begin
  if not private.is_member(p_shop) then raise exception 'not_found'; end if;
  return query
  select a.id,
    case when a.status = 'approved' and upper(a.during) <= now() then 'done' else a.status end,
    a.source, a.staff_id, st.name, a.customer_id, a.customer_name,
    case when v_owner then c.phone end, a.service_code, a.service_name, l.s::date,
    to_char(l.s, 'HH24:MI'), to_char(upper(a.during) at time zone sh.timezone, 'HH24:MI'),
    (extract(epoch from upper(a.during) - lower(a.during)) / 60)::int, a.respond_by,
    lower(a.during) <= now()
  from public.appointments a
  join public.shops sh on sh.id = a.shop_id
  join public.staff st on st.id = a.staff_id
  join public.customers c on c.id = a.customer_id
  cross join lateral (select lower(a.during) at time zone sh.timezone as s) l
  where a.shop_id = p_shop and (v_owner or private.is_staff_self(a.staff_id))
    and case when p_day is null
      then a.status = 'pending' and a.respond_by > now()
      else l.s::date = p_day and (a.status in ('approved', 'done', 'no_show')
                                  or (a.status = 'pending' and a.respond_by > now())) end
  order by lower(a.during);
end $$;

-- p_services boşsa çalışan bütün hizmetleri verir
create function public.set_staff_services(p_staff uuid, p_services uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v_shop uuid;
begin
  select shop_id into v_shop from public.staff where id = p_staff;
  if v_shop is null or not private.is_owner(v_shop) then raise exception 'not_found'; end if;
  update public.staff set all_services = p_services is null where id = p_staff;
  delete from public.staff_services where staff_id = p_staff;
  insert into public.staff_services (shop_id, staff_id, service_id)
    select v_shop, p_staff, s.id from public.services s
    where s.shop_id = v_shop and s.id = any (p_services);
end $$;

-- Haftalık saatleri ve molayı tek seferde yazar. p_staff boşsa dükkanın genel saati.
-- p_hours: [{"weekday":1,"opens":"09:00","closes":"20:00"}], p_breaks: [{"starts":"13:00","ends":"14:00"}]
create function public.set_hours(p_shop uuid, p_staff uuid, p_hours jsonb, p_breaks jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner(p_shop) then raise exception 'not_found'; end if;
  delete from public.work_hours where shop_id = p_shop and staff_id is not distinct from p_staff;
  delete from public.breaks where shop_id = p_shop and staff_id is not distinct from p_staff;
  insert into public.work_hours (shop_id, staff_id, weekday, opens, closes)
    select p_shop, p_staff, h.weekday, h.opens, h.closes
    from jsonb_to_recordset(p_hours) as h (weekday int, opens time, closes time);
  insert into public.breaks (shop_id, staff_id, weekday, starts, ends)
    select p_shop, p_staff, b.weekday, b.starts, b.ends
    from jsonb_to_recordset(p_breaks) as b (weekday int, starts time, ends time);
  if p_staff is not null then
    update public.staff set custom_hours = true where id = p_staff and shop_id = p_shop;
  end if;
end $$;

create function public.create_staff_invite(p_staff uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_shop uuid; v_code text;
begin
  select shop_id into v_shop from public.staff where id = p_staff and active and user_id is null;
  if v_shop is null or not private.is_owner(v_shop) then raise exception 'not_found'; end if;
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.staff_invites (code, staff_id, expires_at)
  values (v_code, p_staff, now() + interval '7 days')
  on conflict (staff_id) do update set code = excluded.code, expires_at = excluded.expires_at;
  return v_code;
end $$;

create function public.accept_staff_invite(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_staff uuid; v_shop uuid;
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  delete from public.staff_invites
    where code = upper(trim(p_code)) and expires_at > now() returning staff_id into v_staff;
  if v_staff is null then raise exception 'invite_invalid'; end if;
  update public.staff set user_id = auth.uid()
    where id = v_staff and user_id is null and active returning shop_id into v_shop;
  if v_shop is null then raise exception 'invite_invalid'; end if;
  return v_shop;
exception when unique_violation then raise exception 'already_staff';
end $$;

revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon;
revoke execute on function private.work_ranges(uuid, date), private.able_staff(uuid, uuid),
  private.slots(uuid, uuid, date, uuid, timestamptz),
  private.respond_deadline(uuid, timestamptz, timestamptz), private.sweep(uuid),
  private.make_slug(text) from authenticated;
grant execute on function public.free_slots(uuid, uuid, date, uuid),
  public.search_shops(public.audience, text, text, text, text), public.shop_page(text)
  to anon, authenticated;
grant execute on function
  public.request_appointment(uuid, uuid, timestamptz, uuid, int, boolean),
  public.decide_appointment(uuid, boolean), public.cancel_appointment(uuid),
  public.add_manual_appointment(uuid, uuid, timestamp, text, text, int),
  public.agenda(uuid, date), public.set_staff_services(uuid, uuid[]),
  public.set_hours(uuid, uuid, jsonb, jsonb), public.create_staff_invite(uuid),
  public.accept_staff_invite(text),
  public.mark_no_show(uuid, boolean), public.inactive_customers(uuid, int),
  public.create_shop(text, public.shop_kind, text, text, text, text, text, text[])
  to authenticated;
