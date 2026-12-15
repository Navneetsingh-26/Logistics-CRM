-- Phase 3, part 2: driver page, documents, expenses, rates, expiry dates, reports.

-- ------------------------------------------- expiry dates and driver login
alter table public.drivers
  add column license_expiry date,
  add column user_id uuid unique references auth.users (id) on delete set null;
alter table public.vehicles
  add column insurance_expiry date,
  add column permit_expiry date,
  add column puc_expiry date;

-- Staff may edit drivers, but only an admin may connect a driver to a login (see admin_set_user).
revoke insert, update on public.drivers from authenticated;
grant insert (name, phone, license_number, license_expiry, availability, notes),
      update (name, phone, license_number, license_expiry, availability, notes)
  on public.drivers to authenticated;

create function public.expiring_papers(p_days int default 30)
returns table (entity text, id uuid, name text, paper text, expires_on date)
language sql stable set search_path = ''
as $$
  select * from (
    select 'drivers', d.id, d.name, 'Licence', d.license_expiry from public.drivers d
    union all select 'vehicles', v.id, v.vehicle_number, 'Insurance', v.insurance_expiry from public.vehicles v
    union all select 'vehicles', v.id, v.vehicle_number, 'Permit', v.permit_expiry from public.vehicles v
    union all select 'vehicles', v.id, v.vehicle_number, 'PUC', v.puc_expiry from public.vehicles v
  ) as papers (entity, id, name, paper, expires_on)
  where expires_on <= public.app_today() + p_days
  order by expires_on, name
$$;

-- Change a person's role and, for a driver, which driver record is theirs.
create function public.admin_set_user(p_user_id uuid, p_role public.app_role, p_driver_id uuid default null) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_user_id = auth.uid() then raise exception 'You cannot change your own role' using errcode = 'P0409'; end if;
  if (p_role = 'driver') <> (p_driver_id is not null) then
    raise exception 'Choose a driver record for the driver role, and only for that role' using errcode = 'P0409';
  end if;
  update public.profiles set role = p_role where id = p_user_id;
  if not found then raise exception 'User not found' using errcode = 'P0404'; end if;
  update public.drivers set user_id = null where user_id = p_user_id;
  if p_driver_id is not null then
    update public.drivers set user_id = p_user_id where id = p_driver_id and user_id is null;
    if not found then raise exception 'This driver record does not exist or already has a login' using errcode = 'P0409'; end if;
  end if;
end $$;
-- Roles now change only through the function above.
revoke update on public.profiles from authenticated;
drop policy "admin updates other profiles" on public.profiles;

-- ------------------------------------------------------------- driver page
-- A driver has no access to any table. These functions return only their own trips,
-- without the price or office notes.
create function public.my_driver_id() returns uuid
language sql stable security definer set search_path = ''
as $$
  select d.id from public.drivers d join public.profiles p on p.id = d.user_id
  where d.user_id = (select auth.uid()) and p.role = 'driver'
$$;

create function public.is_my_trip(p_shipment_id text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.shipments s
    where s.id::text = p_shipment_id and s.driver_id = (select public.my_driver_id()) and s.status <> 'cancelled')
$$;

-- Returns what the optional email hook needs (see src/lib/notify.ts).
create function public.driver_set_status(p_shipment_id uuid, p_status public.shipment_status, p_note text default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  -- Same answer for "does not exist" and "not yours".
  if not public.is_my_trip(p_shipment_id::text) then raise exception 'Trip not found' using errcode = 'P0404'; end if;
  if p_status = 'cancelled' then raise exception 'Only the office can cancel a shipment' using errcode = 'P0409'; end if;
  perform public.set_shipment_status(p_shipment_id, p_status, p_note);
  return (select jsonb_build_object('tracking_number', s.tracking_number, 'status', s.status, 'customer_email', c.email)
    from public.shipments s join public.customers c on c.id = s.customer_id where s.id = p_shipment_id);
end $$;

-- --------------------------------------------------------------- documents
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  kind text not null check (kind in ('pod', 'eway_bill', 'lr', 'invoice', 'other')),
  file_name text not null check (char_length(file_name) between 1 and 200),
  path text not null unique,
  mime_type text not null,
  size_bytes int not null check (size_bytes > 0),
  uploaded_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint file_in_shipment_folder check (path like shipment_id::text || '/%')
);
create index documents_shipment_idx on public.documents (shipment_id);

alter table public.documents enable row level security;
create policy "staff read" on public.documents for select to authenticated using ((select public.is_staff()));
create policy "driver reads own uploads" on public.documents for select to authenticated
  using ((select public.my_driver_id()) is not null and uploaded_by = (select auth.uid()));
create policy "staff insert" on public.documents for insert to authenticated
  with check ((select public.is_staff()) and uploaded_by = (select auth.uid()));
create policy "driver adds proof to own trip" on public.documents for insert to authenticated
  with check (kind = 'pod' and uploaded_by = (select auth.uid()) and public.is_my_trip(shipment_id::text));
create policy "admin or uploading staff delete" on public.documents for delete to authenticated
  using ((select public.is_admin()) or ((select public.is_staff()) and uploaded_by = (select auth.uid())));

-- Private bucket. Files are opened with short-lived signed links only.
-- 4 MB: free Vercel functions accept requests up to 4.5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shipment-documents', 'shipment-documents', false, 4194304, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

-- Files are stored as <shipment id>/<random name>.
create policy "shipment documents: staff read" on storage.objects for select to authenticated
  using (bucket_id = 'shipment-documents' and (select public.is_staff()));
create policy "shipment documents: staff upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'shipment-documents' and (select public.is_staff()));
create policy "shipment documents: driver upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'shipment-documents' and public.is_my_trip((storage.foldername(name))[1]));
create policy "shipment documents: admin or uploading staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'shipment-documents' and ((select public.is_admin()) or ((select public.is_staff()) and owner_id = (select auth.uid())::text)));

create function public.driver_trips() returns table (
  id uuid, tracking_number text, status public.shipment_status, origin text, destination text, pickup_date date, delivery_date date,
  delivered_at timestamptz, weight_kg numeric, vehicle_number text, company text, contact_name text, phone text, address text, proof_count bigint)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.tracking_number, s.status, s.origin, s.destination, s.pickup_date, s.delivery_date,
    s.delivered_at, s.weight_kg, v.vehicle_number, c.company, c.contact_name, c.phone, c.address,
    (select count(*) from public.documents d where d.shipment_id = s.id and d.kind = 'pod')
  from public.shipments s
  join public.customers c on c.id = s.customer_id
  left join public.vehicles v on v.id = s.vehicle_id
  where s.driver_id = (select public.my_driver_id()) and s.status <> 'cancelled'
    and (s.delivered_at is null or s.delivered_at > now() - interval '30 days')
  order by (s.status = 'delivered'), s.pickup_date, s.created_at
$$;

-- ---------------------------------------------------------------- expenses
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  category text not null check (category in ('fuel', 'toll', 'driver_allowance', 'loading', 'carrier', 'repair', 'other')),
  amount numeric(12, 2) not null check (amount > 0),
  spent_on date not null,
  notes text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index expenses_shipment_idx on public.expenses (shipment_id);
create trigger expenses_touch before update on public.expenses for each row execute function public.touch_updated_at();
alter table public.expenses enable row level security;
create policy "staff read" on public.expenses for select to authenticated using ((select public.is_staff()));
create policy "staff insert" on public.expenses for insert to authenticated with check ((select public.is_staff()));
create policy "staff update" on public.expenses for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "admin delete" on public.expenses for delete to authenticated using ((select public.is_admin()));

-- ------------------------------------------------------------------- rates
-- price = base + km x per_km + kg x per_kg, but never less than minimum
create table public.rate_cards (
  id text primary key check (id in ('mini_truck', 'lcv', 'truck', 'trailer', 'container')),
  base_fare numeric(10, 2) not null check (base_fare >= 0),
  per_km numeric(8, 2) not null check (per_km >= 0),
  per_kg numeric(8, 2) not null check (per_kg >= 0),
  minimum_price numeric(10, 2) not null check (minimum_price >= 0),
  updated_at timestamptz not null default now()
);
insert into public.rate_cards (id, base_fare, per_km, per_kg, minimum_price) values
  ('mini_truck', 500, 14, 0.50, 1500), ('lcv', 900, 20, 0.60, 3000), ('truck', 2000, 32, 0.80, 8000),
  ('trailer', 4000, 48, 0.90, 15000), ('container', 4500, 52, 0.90, 18000);
create trigger rate_cards_touch before update on public.rate_cards for each row execute function public.touch_updated_at();
alter table public.rate_cards enable row level security;
create policy "staff read" on public.rate_cards for select to authenticated using ((select public.is_staff()));
create policy "admin update" on public.rate_cards for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ----------------------------------------------------------------- reports
-- Money counts on the day of delivery. All prices are before GST.
create function public.business_report(p_from date, p_to date) returns jsonb
language sql stable set search_path = ''
as $$
  with delivered as (
    select s.*, (s.delivered_at at time zone 'Asia/Kolkata')::date as delivered_on,
      coalesce((select sum(e.amount) from public.expenses e where e.shipment_id = s.id), 0) as cost
    from public.shipments s
    where s.status = 'delivered' and (s.delivered_at at time zone 'Asia/Kolkata')::date between p_from and p_to
  )
  select jsonb_build_object(
    'totals', (select jsonb_build_object('shipments', count(*), 'revenue', coalesce(sum(price), 0),
      'expenses', coalesce(sum(cost), 0), 'profit', coalesce(sum(price - cost), 0)) from delivered),
    'top_customers', (select coalesce(jsonb_agg(t), '[]') from (
      select c.id, c.company, count(*) as shipments, sum(d.price) as revenue
      from delivered d join public.customers c on c.id = d.customer_id
      group by c.id, c.company order by revenue desc, c.company limit 10) t),
    'revenue_by_route', (select coalesce(jsonb_agg(t), '[]') from (
      select initcap(trim(origin)) || ' → ' || initcap(trim(destination)) as route, count(*) as shipments, sum(price) as revenue, sum(price - cost) as profit
      from delivered group by 1 order by revenue desc, route limit 10) t),
    -- Late = delivered after the promised date, or still on the way after it.
    'late_deliveries', (select coalesce(jsonb_agg(t), '[]') from (
      select s.id, s.tracking_number, c.company, s.delivery_date, (s.delivered_at at time zone 'Asia/Kolkata')::date as delivered_on,
        coalesce((s.delivered_at at time zone 'Asia/Kolkata')::date, public.app_today()) - s.delivery_date as days_late
      from public.shipments s join public.customers c on c.id = s.customer_id
      where s.status <> 'cancelled' and s.delivery_date between p_from and p_to
        and coalesce((s.delivered_at at time zone 'Asia/Kolkata')::date, public.app_today()) > s.delivery_date
      order by days_late desc, s.tracking_number limit 100) t)
  )
$$;

-- ----------------------------------------------------------------- grants
revoke all on public.documents, public.expenses, public.rate_cards from anon, authenticated;
grant select, delete on public.documents to authenticated;
grant insert (id, shipment_id, kind, file_name, path, mime_type, size_bytes) on public.documents to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant select on public.rate_cards to authenticated;
grant update (base_fare, per_km, per_kg, minimum_price) on public.rate_cards to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.track_shipment(text) to anon;
grant execute on function
  public.expiring_papers(int), public.admin_set_user(uuid, public.app_role, uuid), public.my_driver_id(), public.is_my_trip(text),
  public.driver_trips(), public.driver_set_status(uuid, public.shipment_status, text), public.business_report(date, date)
to authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
