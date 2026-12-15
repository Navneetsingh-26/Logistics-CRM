-- Phase 1: users, customers, drivers, vehicles, shipments, dashboard.
-- Every table has row-level security (RLS) switched on. RLS is the second lock:
-- even if someone skips our API and talks to Supabase directly, the rules hold.

create type public.app_role as enum ('pending', 'staff', 'admin');
create type public.shipment_status as enum ('booked', 'picked_up', 'in_transit', 'delivered', 'cancelled');

-- The business works on Indian time, the database on UTC.
create function public.app_today() returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role public.app_role not null default 'pending',
  created_at timestamptz not null default now()
);

-- A new login gets the role "pending", which can see nothing until an admin
-- gives it a real role. So an open sign-up can never become staff by itself.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- "security definer" lets these read profiles without triggering RLS again.
create function public.current_app_role() returns public.app_role
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = (select auth.uid()) $$;

create function public.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select public.current_app_role()) in ('staff', 'admin'), false) $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select public.current_app_role()) = 'admin', false) $$;

alter table public.profiles enable row level security;
create policy "read own profile or admin reads all" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
-- An admin can change other people, but not their own row. This stops the last
-- admin from locking everybody out.
create policy "admin updates other profiles" on public.profiles
  for update to authenticated
  using ((select public.is_admin()) and id <> (select auth.uid()))
  with check ((select public.is_admin()) and id <> (select auth.uid()));

-- --------------------------------------------------------------- customers
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  company text not null check (char_length(company) between 2 and 160),
  contact_name text not null check (char_length(contact_name) between 2 and 120),
  phone text not null check (phone ~ '^\+?[0-9]{10,14}$'),
  email text,
  address text,
  notes text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customers_company_idx on public.customers (lower(company));

-- ---------------------------------------------------- drivers and vehicles
create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  phone text not null check (phone ~ '^\+?[0-9]{10,14}$'),
  license_number text unique,
  availability text not null default 'available' check (availability in ('available', 'on_trip', 'off_duty')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  vehicle_number text not null unique check (vehicle_number ~ '^[A-Z0-9]{6,11}$'),
  vehicle_type text not null check (vehicle_type in ('mini_truck', 'lcv', 'truck', 'trailer', 'container')),
  capacity_kg numeric(10, 2) check (capacity_kg > 0),
  availability text not null default 'available' check (availability in ('available', 'on_trip', 'off_duty')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- --------------------------------------------------------------- shipments
-- 12 random characters from 32 = about 1 billion billion options.
-- 0, 1, I and O are left out because people mix them up.
create function public.generate_tracking_number() returns text
language plpgsql volatile set search_path = ''
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  bytes bytea := extensions.gen_random_bytes(12);
  code text := '';
begin
  for i in 0..11 loop
    code := code || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return 'TRK-' || code;
end $$;

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  tracking_number text not null unique default public.generate_tracking_number(),
  customer_id uuid not null references public.customers (id) on delete restrict,
  origin text not null check (char_length(origin) between 2 and 160),
  destination text not null check (char_length(destination) between 2 and 160),
  carrier text,
  driver_id uuid references public.drivers (id) on delete restrict,
  vehicle_id uuid references public.vehicles (id) on delete restrict,
  pickup_date date not null,
  delivery_date date not null,
  delivered_at timestamptz,
  weight_kg numeric(10, 2) not null check (weight_kg > 0),
  price numeric(12, 2) not null check (price >= 0),
  status public.shipment_status not null default 'booked',
  notes text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint delivery_after_pickup check (delivery_date >= pickup_date)
);
create index shipments_status_idx on public.shipments (status);
create index shipments_customer_idx on public.shipments (customer_id);
create index shipments_driver_idx on public.shipments (driver_id);
create index shipments_vehicle_idx on public.shipments (vehicle_id);
create index shipments_created_idx on public.shipments (created_at desc);

create table public.shipment_status_history (
  id bigint generated always as identity primary key,
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  status public.shipment_status not null,
  note text,
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default now()
);
create index history_shipment_idx on public.shipment_status_history (shipment_id, changed_at);

-- The database, not the app, decides which status may follow which.
create function public.shipment_before_write() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- Ignore any value the caller sent for these.
    new.tracking_number := public.generate_tracking_number();
    new.status := 'booked';
    new.delivered_at := null;
    return new;
  end if;

  new.tracking_number := old.tracking_number;
  new.delivered_at := old.delivered_at;
  if new.status is distinct from old.status then
    if not (
      (old.status = 'booked' and new.status in ('picked_up', 'cancelled')) or
      (old.status = 'picked_up' and new.status in ('in_transit', 'cancelled')) or
      (old.status = 'in_transit' and new.status in ('delivered', 'cancelled'))
    ) then
      raise exception 'A shipment cannot go from % to %', old.status, new.status
        using errcode = 'P0409';
    end if;
    if new.status = 'delivered' then new.delivered_at := now(); end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Runs as the table owner, so users cannot write fake history rows themselves.
create function public.shipment_after_write() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return null; end if;

  insert into public.shipment_status_history (shipment_id, status, note, changed_by)
  values (new.id, new.status, nullif(current_setting('app.status_note', true), ''), auth.uid());

  -- Keep driver and vehicle availability in step with the trip.
  if new.status = 'picked_up' then
    update public.drivers set availability = 'on_trip' where id = new.driver_id;
    update public.vehicles set availability = 'on_trip' where id = new.vehicle_id;
  elsif new.status in ('delivered', 'cancelled') then
    update public.drivers d set availability = 'available'
      where d.id = new.driver_id and d.availability = 'on_trip' and not exists (
        select 1 from public.shipments s where s.driver_id = d.id and s.status in ('picked_up', 'in_transit'));
    update public.vehicles v set availability = 'available'
      where v.id = new.vehicle_id and v.availability = 'on_trip' and not exists (
        select 1 from public.shipments s where s.vehicle_id = v.id and s.status in ('picked_up', 'in_transit'));
  end if;
  return null;
end $$;

create trigger shipments_before before insert or update on public.shipments
  for each row execute function public.shipment_before_write();
create trigger shipments_after after insert or update on public.shipments
  for each row execute function public.shipment_after_write();

create trigger customers_touch before update on public.customers for each row execute function public.touch_updated_at();
create trigger drivers_touch before update on public.drivers for each row execute function public.touch_updated_at();
create trigger vehicles_touch before update on public.vehicles for each row execute function public.touch_updated_at();

-- Change the status and save a note in one step.
create function public.set_shipment_status(p_shipment_id uuid, p_status public.shipment_status, p_note text default null)
returns void
language plpgsql set search_path = ''
as $$
begin
  perform set_config('app.status_note', left(coalesce(p_note, ''), 500), true);
  update public.shipments set status = p_status where id = p_shipment_id;
  if not found then raise exception 'Shipment not found' using errcode = 'P0404'; end if;
  perform set_config('app.status_note', '', true);
end $$;

-- -------------------------------------------------------------------- RLS
-- Staff and admin: read, add, edit. Only admin: delete.
do $$
declare t text;
begin
  foreach t in array array['customers', 'drivers', 'vehicles', 'shipments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "staff read" on public.%I for select to authenticated using ((select public.is_staff()))', t);
    execute format('create policy "staff insert" on public.%I for insert to authenticated with check ((select public.is_staff()))', t);
    execute format('create policy "staff update" on public.%I for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()))', t);
    execute format('create policy "admin delete" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;

alter table public.shipment_status_history enable row level security;
create policy "staff read" on public.shipment_status_history
  for select to authenticated using ((select public.is_staff()));

-- -------------------------------------------------------------- dashboard
create function public.dashboard_stats() returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'by_status', (
      select jsonb_object_agg(s.status, (select count(*) from public.shipments x where x.status = s.status))
      from unnest(enum_range(null::public.shipment_status)) as s(status)),
    -- The week starts on Monday.
    'shipments_this_week', (
      select count(*) from public.shipments
      where (created_at at time zone 'Asia/Kolkata')::date >= date_trunc('week', public.app_today())::date),
    -- Revenue = price, before GST, of trips delivered this month.
    'revenue_this_month', (
      select coalesce(sum(price), 0) from public.shipments
      where status = 'delivered'
        and (delivered_at at time zone 'Asia/Kolkata')::date >= date_trunc('month', public.app_today())::date)
  )
$$;

-- ----------------------------------------------------------------- grants
-- Visitors who are not logged in (anon) get nothing at all.
-- (New Supabase projects no longer grant table access automatically, so be explicit.)
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon;
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema public revoke all on tables from anon;

grant select, insert, update, delete on public.customers, public.drivers, public.vehicles, public.shipments to authenticated;
grant select on public.shipment_status_history, public.profiles to authenticated;
grant update (full_name, role) on public.profiles to authenticated;
grant execute on function
  public.app_today(), public.current_app_role(), public.is_staff(), public.is_admin(),
  public.generate_tracking_number(), public.set_shipment_status(uuid, public.shipment_status, text),
  public.dashboard_stats()
to authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
