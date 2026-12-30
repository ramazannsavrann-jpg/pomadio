-- Pomadio temel şema: dükkan, çalışan, hizmet, çalışma saati, müşteri, randevu.
-- Kural: tablolar yalnız dükkanın kendi kişilerine açıktır. Müşteri dükkanı ve boş
-- saatleri fonksiyonlardan görür, tablolara doğrudan yazamaz.

create extension if not exists btree_gist with schema extensions;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create type public.shop_kind as enum ('men', 'women', 'both');
create type public.audience as enum ('men', 'women');
create type public.appointment_status as enum
  ('pending', 'approved', 'rejected', 'expired', 'cancelled', 'done', 'no_show');
create type public.appointment_source as enum ('app', 'manual');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (length(full_name) <= 80),
  phone text check (length(phone) <= 24),
  lang text not null default 'tr' check (lang in ('tr', 'en', 'ar', 'de', 'es', 'pt', 'fr')),
  created_at timestamptz not null default now()
);

create table public.service_catalog (
  code text primary key,
  audience public.audience not null,
  minutes int not null check (minutes between 5 and 480),
  common boolean not null default false,
  sort int not null
);

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 80),
  slug text not null unique,
  kind public.shop_kind not null,
  country text not null check (country ~ '^[A-Z]{2}$'),
  region text not null check (length(trim(region)) between 1 and 80),
  district text not null check (length(trim(district)) between 1 and 80),
  address text check (length(address) <= 300),
  phone text check (length(phone) <= 24),
  timezone text not null,
  staff_choice boolean not null default true,
  auto_approve boolean not null default false,
  response_minutes int not null default 15 check (response_minutes between 5 and 1440),
  min_lead_minutes int not null default 30 check (min_lead_minutes between 0 and 1440),
  max_days_ahead int not null default 30 check (max_days_ahead between 1 and 180),
  cancel_minutes int not null default 60 check (cancel_minutes between 0 and 2880),
  inactive_days int not null default 30 check (inactive_days between 1 and 730),
  share_text text check (length(share_text) <= 500),
  published boolean not null default true,
  active_until timestamptz not null,
  created_at timestamptz not null default now()
);
create index shops_place on public.shops (country, region, district);
create index shops_owner on public.shops (owner_id);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (length(trim(name)) between 1 and 60),
  active boolean not null default true,
  -- true ise dükkanın saatleri yerine çalışanın kendi saat ve molaları geçerlidir
  custom_hours boolean not null default false,
  -- true: dükkandaki bütün hizmetleri verir. false: yalnız staff_services'te seçilenleri verir
  all_services boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, user_id)
);
create index staff_user on public.staff (user_id);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  code text references public.service_catalog (code),
  custom_name text check (length(trim(custom_name)) between 1 and 60),
  audience public.audience not null,
  minutes int not null check (minutes between 5 and 480),
  price numeric(12, 2) check (price >= 0),
  active boolean not null default true,
  sort int not null default 0,
  unique (shop_id, id),
  unique (shop_id, code),
  check ((code is null) <> (custom_name is null))
);

-- Dükkan sahibinin çalışan için tek tek seçtiği hizmetler
create table public.staff_services (
  shop_id uuid not null,
  service_id uuid not null,
  staff_id uuid not null,
  primary key (staff_id, service_id),
  foreign key (shop_id, service_id) references public.services (shop_id, id) on delete cascade,
  foreign key (shop_id, staff_id) references public.staff (shop_id, id) on delete cascade
);

-- Çalışana özel süre (Elif saçı 30, Mehmet 40 dakikada keser gibi)
create table public.staff_minutes (
  shop_id uuid not null,
  service_id uuid not null,
  staff_id uuid not null,
  minutes int not null check (minutes between 5 and 480),
  primary key (service_id, staff_id),
  foreign key (shop_id, service_id) references public.services (shop_id, id) on delete cascade,
  foreign key (shop_id, staff_id) references public.staff (shop_id, id) on delete cascade
);

-- staff_id boşsa dükkanın genel saatidir. weekday: 1 Pazartesi, 7 Pazar.
create table public.work_hours (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  staff_id uuid,
  weekday int not null check (weekday between 1 and 7),
  opens time not null,
  closes time not null check (closes <> opens),
  foreign key (shop_id, staff_id) references public.staff (shop_id, id) on delete cascade
);
create index work_hours_shop on public.work_hours (shop_id, weekday);

create table public.breaks (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  staff_id uuid,
  weekday int check (weekday between 1 and 7),
  starts time not null,
  ends time not null check (ends > starts),
  foreign key (shop_id, staff_id) references public.staff (shop_id, id) on delete cascade
);
create index breaks_shop on public.breaks (shop_id);

create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  staff_id uuid,
  during tstzrange not null check (not isempty(during)),
  foreign key (shop_id, staff_id) references public.staff (shop_id, id) on delete cascade
);
create index time_off_shop on public.time_off using gist (shop_id extensions.gist_uuid_ops, during);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (length(trim(name)) between 1 and 80),
  phone text check (length(phone) <= 24),
  note text check (length(note) <= 500),
  message_ok boolean not null default false,
  hidden_from_inactive boolean not null default false,
  blocked boolean not null default false,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, user_id)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  staff_id uuid not null,
  service_id uuid not null,
  customer_id uuid not null,
  customer_name text not null,
  service_code text,
  service_name text,
  price numeric(12, 2),
  during tstzrange not null check (not isempty(during)),
  status public.appointment_status not null,
  source public.appointment_source not null,
  any_staff boolean not null default false,
  respond_by timestamptz,
  reminder_minutes int not null default 60 check (reminder_minutes in (0, 30, 60)),
  created_at timestamptz not null default now(),
  foreign key (shop_id, staff_id) references public.staff (shop_id, id),
  foreign key (shop_id, service_id) references public.services (shop_id, id),
  foreign key (shop_id, customer_id) references public.customers (shop_id, id),
  check (status <> 'pending' or respond_by is not null),
  -- Aynı çalışana üst üste iki randevu veritabanı seviyesinde imkansızdır
  constraint no_double_booking exclude using gist
    (staff_id extensions.gist_uuid_ops with =, during with &&)
    where (status in ('pending', 'approved'))
);
create index appointments_shop on public.appointments (shop_id, status);
create index appointments_customer on public.appointments (customer_id);

create table public.appointment_events (
  id bigint generated always as identity primary key,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  status public.appointment_status not null,
  actor uuid,
  created_at timestamptz not null default now()
);
-- Çalışanın kendi hesabını bağladığı tek kullanımlık davet kodu
create table public.staff_invites (
  code text primary key,
  staff_id uuid not null unique references public.staff (id) on delete cascade,
  expires_at timestamptz not null
);
alter table public.staff_invites enable row level security;
create index appointment_events_appointment on public.appointment_events (appointment_id);

create function private.log_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.appointment_events (appointment_id, status, actor)
    values (new.id, new.status, auth.uid());
  end if;
  return null;
end $$;
create trigger appointments_log after insert or update of status on public.appointments
  for each row execute function private.log_status();

create function private.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80));
  return null;
end $$;
create trigger pomadio_new_user after insert on auth.users
  for each row execute function private.new_user();

create function private.check_timezone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid_timezone' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger shops_timezone before insert or update of timezone on public.shops
  for each row execute function private.check_timezone();

-- Yetki ------------------------------------------------------------------

create function private.is_owner(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shops where id = p_shop and owner_id = auth.uid());
$$;

create function private.is_member(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_owner(p_shop) or exists (
    select 1 from public.staff where shop_id = p_shop and user_id = auth.uid() and active);
$$;

create function private.is_staff_self(p_staff uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff where id = p_staff and user_id = auth.uid() and active);
$$;

create function private.is_customer_self(p_customer uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.customers where id = p_customer and user_id = auth.uid());
$$;

revoke all on all functions in schema private from public;
grant execute on function private.is_owner(uuid), private.is_member(uuid),
  private.is_staff_self(uuid), private.is_customer_self(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.service_catalog enable row level security;
alter table public.shops enable row level security;
alter table public.staff enable row level security;
alter table public.services enable row level security;
alter table public.staff_services enable row level security;
alter table public.staff_minutes enable row level security;
alter table public.work_hours enable row level security;
alter table public.breaks enable row level security;
alter table public.time_off enable row level security;
alter table public.customers enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_events enable row level security;

revoke all on all tables in schema public from anon, authenticated;

grant select on public.service_catalog to anon, authenticated;
create policy catalog_read on public.service_catalog for select using (true);

grant select, update (full_name, phone, lang) on public.profiles to authenticated;
create policy profile_self on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- active_until ve owner_id istemciden değiştirilemez
grant select, update (name, kind, region, district, address, phone, timezone, staff_choice,
  auto_approve, response_minutes, min_lead_minutes, max_days_ahead, cancel_minutes,
  inactive_days, share_text, published) on public.shops to authenticated;
create policy shop_read on public.shops for select to authenticated using (private.is_member(id));
create policy shop_update on public.shops for update to authenticated
  using (private.is_owner(id)) with check (private.is_owner(id));

do $$
declare t text;
begin
  foreach t in array array['staff', 'services', 'staff_services', 'staff_minutes',
                           'work_hours', 'breaks', 'time_off'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy member_read on public.%I for select to authenticated using (private.is_member(shop_id))', t);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check (private.is_owner(shop_id))', t);
    execute format('create policy owner_update on public.%I for update to authenticated using (private.is_owner(shop_id)) with check (private.is_owner(shop_id))', t);
    execute format('create policy owner_delete on public.%I for delete to authenticated using (private.is_owner(shop_id))', t);
  end loop;
end $$;

-- Bir çalışana hesap bağlamak davetle olacak, sahip başkasının hesabını elle yazamaz
revoke insert, update on public.staff from authenticated;
grant insert (shop_id, name, active, custom_hours, all_services, sort),
  update (name, active, custom_hours, all_services, sort) on public.staff to authenticated;

-- Müşteri telefonları yalnız dükkan sahibine açıktır
grant select, update (name, phone, note, hidden_from_inactive, blocked)
  on public.customers to authenticated;
create policy customer_owner on public.customers for select to authenticated
  using (private.is_owner(shop_id));
create policy customer_owner_update on public.customers for update to authenticated
  using (private.is_owner(shop_id)) with check (private.is_owner(shop_id));

grant select on public.appointments, public.appointment_events to authenticated;
create policy appointment_read on public.appointments for select to authenticated using (
  private.is_owner(shop_id) or private.is_staff_self(staff_id)
  or private.is_customer_self(customer_id));
create policy event_read on public.appointment_events for select to authenticated using (
  exists (select 1 from public.appointments a
          where a.id = appointment_id and private.is_owner(a.shop_id)));

-- Hazır hizmet listesi ----------------------------------------------------

insert into public.service_catalog (code, audience, minutes, common, sort) values
  ('w_cut', 'women', 45, true, 10), ('w_fringe', 'women', 15, false, 20),
  ('w_blowdry', 'women', 30, true, 30), ('w_wavy_blowdry', 'women', 40, false, 40),
  ('w_curling', 'women', 45, true, 50), ('w_root_color', 'women', 75, true, 60),
  ('w_full_color', 'women', 120, true, 70), ('w_highlights', 'women', 120, true, 80),
  ('w_ombre', 'women', 180, false, 90), ('w_bleach', 'women', 180, false, 100),
  ('w_perm', 'women', 150, false, 110), ('w_keratin', 'women', 120, true, 120),
  ('w_brazilian', 'women', 150, false, 130), ('w_updo', 'women', 60, true, 140),
  ('w_engagement', 'women', 90, false, 150), ('w_bridal', 'women', 150, false, 160),
  ('w_makeup', 'women', 60, false, 170), ('w_brow', 'women', 15, true, 180),
  ('w_wax', 'women', 30, false, 190), ('w_manicure', 'women', 45, false, 200),
  ('w_pedicure', 'women', 45, false, 210),
  ('m_cut', 'men', 40, true, 10), ('m_fade', 'men', 45, false, 20),
  ('m_shave', 'men', 20, true, 30), ('m_beard_shape', 'men', 25, false, 40),
  ('m_cut_shave', 'men', 60, true, 50), ('m_kids', 'men', 30, false, 60),
  ('m_neck', 'men', 10, false, 70), ('m_wash_blowdry', 'men', 15, false, 80),
  ('m_face_wax', 'men', 15, false, 90), ('m_brow', 'men', 10, false, 100),
  ('m_mask', 'men', 15, false, 110), ('m_skin_care', 'men', 30, true, 120),
  ('m_hair_color', 'men', 60, true, 130), ('m_beard_color', 'men', 30, false, 140),
  ('m_keratin', 'men', 60, false, 150), ('m_straighten', 'men', 90, false, 160),
  ('m_perm', 'men', 90, false, 170), ('m_all', 'men', 90, true, 180),
  ('m_groom', 'men', 120, false, 190);
