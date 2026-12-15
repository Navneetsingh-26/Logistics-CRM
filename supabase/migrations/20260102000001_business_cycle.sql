-- Phase 2: leads, quotes, GST invoices, public tracking.

create type public.lead_stage as enum ('new_lead', 'quote_sent', 'won', 'lost');
create type public.quote_status as enum ('draft', 'sent', 'accepted', 'rejected');

-- ------------------------------------------------------ GST details
-- state_code is the 2-digit GST state code (27 = Maharashtra). The first two
-- characters of a GSTIN are always the state code, so we fill it from there.
alter table public.customers
  add column gstin text check (gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$'),
  add column state_code text check (state_code ~ '^[0-9]{2}$');

create function public.fill_state_code() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if new.gstin is not null then new.state_code := left(new.gstin, 2); end if;
  return new;
end $$;
create trigger customers_state before insert or update on public.customers
  for each row execute function public.fill_state_code();

-- Your own company. Always exactly one row.
create table public.company_settings (
  id text primary key default 'company' check (id = 'company'),
  name text not null check (char_length(name) between 2 and 160),
  address text,
  phone text,
  email text,
  gstin text check (gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$'),
  state_code text not null check (state_code ~ '^[0-9]{2}$'),
  updated_at timestamptz not null default now()
);
insert into public.company_settings (name, state_code) values ('Your Company Name', '27');
create trigger settings_state before update on public.company_settings
  for each row execute function public.fill_state_code();
create trigger settings_touch before update on public.company_settings
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------------- leads
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  company text not null check (char_length(company) between 2 and 160),
  contact_name text not null check (char_length(contact_name) between 2 and 120),
  phone text not null check (phone ~ '^\+?[0-9]{10,14}$'),
  email text,
  source text,
  stage public.lead_stage not null default 'new_lead',
  next_follow_up date,
  notes text,
  customer_id uuid references public.customers (id) on delete set null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_stage_idx on public.leads (stage);
create index leads_follow_up_idx on public.leads (next_follow_up) where stage in ('new_lead', 'quote_sent');
create index leads_customer_idx on public.leads (customer_id);
create trigger leads_touch before update on public.leads for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------------ quotes
create sequence public.quote_number_seq;

-- 7 -> "0007", and 12345 stays "12345".
create function public.pad4(n bigint) returns text
language sql immutable set search_path = ''
as $$ select lpad(n::text, greatest(4, length(n::text)), '0') $$;

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  quote_number text not null unique default ('Q-' || public.pad4(nextval('public.quote_number_seq'))),
  lead_id uuid references public.leads (id) on delete restrict,
  customer_id uuid references public.customers (id) on delete restrict,
  origin text not null check (char_length(origin) between 2 and 160),
  destination text not null check (char_length(destination) between 2 and 160),
  vehicle_type text not null check (vehicle_type in ('mini_truck', 'lcv', 'truck', 'trailer', 'container')),
  distance_km numeric(8, 1) check (distance_km > 0),
  weight_kg numeric(10, 2) not null check (weight_kg > 0),
  price numeric(12, 2) not null check (price >= 0),
  pickup_date date not null,
  delivery_date date not null,
  valid_until date not null,
  status public.quote_status not null default 'draft',
  shipment_id uuid unique references public.shipments (id) on delete set null,
  notes text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quote_for_someone check (lead_id is not null or customer_id is not null),
  constraint delivery_after_pickup check (delivery_date >= pickup_date)
);
create index quotes_lead_idx on public.quotes (lead_id);
create index quotes_customer_idx on public.quotes (customer_id);

create function public.quote_before_write() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'draft';
    new.shipment_id := null;
    return new;
  end if;

  if old.status in ('accepted', 'rejected') then
    -- A closed quote is a record of what was agreed. Only the shipment link may change.
    if (to_jsonb(new) - array['shipment_id', 'updated_at']) is distinct from (to_jsonb(old) - array['shipment_id', 'updated_at']) then
      raise exception 'This quote is %, so it cannot be changed', old.status using errcode = 'P0409';
    end if;
  elsif new.status is distinct from old.status then
    if not ((old.status = 'draft' and new.status = 'sent') or (old.status = 'sent' and new.status in ('accepted', 'rejected'))) then
      raise exception 'A quote cannot go from % to %', old.status, new.status using errcode = 'P0409';
    end if;
    if new.status = 'accepted' and new.valid_until < public.app_today() then
      raise exception 'This quote has expired. Change the "valid until" date first.' using errcode = 'P0409';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Keep the lead's place in the pipeline in step with its quotes.
create function public.quote_after_write() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.lead_id is not null and new.status is distinct from old.status then
    if new.status = 'sent' then
      update public.leads set stage = 'quote_sent' where id = new.lead_id and stage in ('new_lead', 'lost');
    elsif new.status = 'accepted' then
      update public.leads set stage = 'won', next_follow_up = null where id = new.lead_id;
    end if;
  end if;
  return null;
end $$;

create trigger quotes_before before insert or update on public.quotes
  for each row execute function public.quote_before_write();
create trigger quotes_after after update on public.quotes
  for each row execute function public.quote_after_write();

-- Accepted quote -> shipment. Everything happens, or nothing does.
-- Runs as owner because staff may not set quotes.shipment_id by hand, so it checks the role itself.
create function public.convert_quote(p_quote_id uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  q public.quotes;
  l public.leads;
  v_customer uuid;
  v_shipment uuid;
begin
  if not public.is_staff() then raise exception 'Not allowed' using errcode = '42501'; end if;

  -- "for update" makes a second click wait, so it cannot create a second shipment.
  select * into q from public.quotes where id = p_quote_id for update;
  if not found then raise exception 'Quote not found' using errcode = 'P0404'; end if;
  if q.status <> 'accepted' then raise exception 'Only an accepted quote can become a shipment' using errcode = 'P0409'; end if;
  if q.shipment_id is not null then raise exception 'This quote already has a shipment' using errcode = 'P0409'; end if;

  v_customer := q.customer_id;
  if v_customer is null then
    select * into l from public.leads where id = q.lead_id for update;
    v_customer := l.customer_id;
    if v_customer is null then
      insert into public.customers (company, contact_name, phone, email)
      values (l.company, l.contact_name, l.phone, l.email) returning id into v_customer;
      update public.leads set customer_id = v_customer where id = l.id;
    end if;
  end if;

  insert into public.shipments (customer_id, origin, destination, pickup_date, delivery_date, weight_kg, price, notes)
  values (v_customer, q.origin, q.destination, q.pickup_date, q.delivery_date, q.weight_kg, q.price, 'From quote ' || q.quote_number)
  returning id into v_shipment;

  update public.quotes set shipment_id = v_shipment where id = q.id;
  return v_shipment;
end $$;

-- ---------------------------------------------------------------- invoices
-- GST needs numbers in order without gaps, starting again each financial year (April to March).
create table public.invoice_counters (financial_year text primary key, last_number int not null);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  customer_id uuid not null references public.customers (id) on delete restrict,
  shipment_id uuid unique references public.shipments (id) on delete restrict,
  issue_date date not null default public.app_today(),
  due_date date not null,
  description text not null check (char_length(description) between 2 and 300),
  taxable_amount numeric(12, 2) not null check (taxable_amount > 0),
  gst_rate numeric(4, 2) not null check (gst_rate in (0, 5, 12, 18)),
  cgst numeric(12, 2) not null,
  sgst numeric(12, 2) not null,
  igst numeric(12, 2) not null,
  total numeric(12, 2) not null,
  paid_on date,
  -- Copies of both parties on the issue date. Later address changes must not change old invoices.
  seller jsonb not null,
  buyer jsonb not null,
  notes text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint due_after_issue check (due_date >= issue_date),
  constraint not_issued_in_future check (issue_date <= public.app_today()),
  constraint paid_after_issue check (paid_on >= issue_date)
);
create index invoices_customer_idx on public.invoices (customer_id);

create function public.invoice_before_write() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_start int;
  v_year text;
  v_number int;
  v_shipment public.shipments;
begin
  if tg_op = 'INSERT' then
    select to_jsonb(s) - array['id', 'updated_at'] into new.seller from public.company_settings s;
    select jsonb_build_object('name', c.company, 'contact_name', c.contact_name, 'phone', c.phone, 'email', c.email,
      'address', c.address, 'gstin', c.gstin, 'state_code', c.state_code)
      into new.buyer from public.customers c where c.id = new.customer_id;
    if new.buyer is null then raise exception 'Customer does not exist' using errcode = '23503'; end if;

    if new.shipment_id is not null then
      select * into v_shipment from public.shipments where id = new.shipment_id;
      if v_shipment.customer_id is distinct from new.customer_id then
        raise exception 'This shipment belongs to another customer' using errcode = 'P0409';
      end if;
      if v_shipment.status = 'cancelled' then
        raise exception 'A cancelled shipment cannot be invoiced' using errcode = 'P0409';
      end if;
    end if;
    new.paid_on := null;
  else
    if old.paid_on is not null and new.paid_on is not null then
      raise exception 'A paid invoice cannot be changed. Mark it as unpaid first.' using errcode = 'P0409';
    end if;
    new.invoice_number := old.invoice_number;
    new.customer_id := old.customer_id;
    new.shipment_id := old.shipment_id;
    new.issue_date := old.issue_date;
    new.seller := old.seller;
    new.buyer := old.buyer;
    new.updated_at := now();
  end if;

  if new.gst_rate > 0 and new.seller ->> 'gstin' is null then
    raise exception 'Add your company GSTIN in Settings before charging GST' using errcode = 'P0409';
  end if;
  if new.gst_rate > 0 and new.buyer ->> 'state_code' is null then
    raise exception 'Add the state or GSTIN of this customer before charging GST' using errcode = 'P0409';
  end if;

  -- Same state: half CGST, half SGST. Different state: all IGST.
  new.cgst := 0; new.sgst := 0; new.igst := 0;
  if new.gst_rate > 0 and new.seller ->> 'state_code' = new.buyer ->> 'state_code' then
    new.cgst := round(new.taxable_amount * new.gst_rate / 200, 2);
    new.sgst := new.cgst;
  elsif new.gst_rate > 0 then
    new.igst := round(new.taxable_amount * new.gst_rate / 100, 2);
  end if;
  new.total := new.taxable_amount + new.cgst + new.sgst + new.igst;

  -- Last step, so a refused invoice does not use up a number.
  if tg_op = 'INSERT' then
    v_start := extract(year from new.issue_date - interval '3 months')::int;
    v_year := lpad((v_start % 100)::text, 2, '0') || '-' || lpad(((v_start + 1) % 100)::text, 2, '0');
    insert into public.invoice_counters as c values (v_year, 1)
      on conflict (financial_year) do update set last_number = c.last_number + 1
      returning last_number into v_number;
    new.invoice_number := 'INV/' || v_year || '/' || public.pad4(v_number);
  end if;
  return new;
end $$;
create trigger invoices_before before insert or update on public.invoices
  for each row execute function public.invoice_before_write();

-- "Overdue" depends on today's date, so it is worked out when you read it.
-- security_invoker: the view follows the access rules of the person reading it.
create view public.invoice_list with (security_invoker = true) as
  select i.*, case
    when i.paid_on is not null then 'paid'
    when i.due_date < public.app_today() then 'overdue'
    else 'unpaid' end as status
  from public.invoices i;

-- --------------------------------------------------------- public tracking
-- The only thing a visitor without a login can call. It returns a fixed list of
-- harmless fields: no customer, price, driver, phone, carrier, weight or notes.
create function public.track_shipment(p_tracking_number text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'tracking_number', s.tracking_number, 'status', s.status, 'origin', s.origin, 'destination', s.destination,
    'pickup_date', s.pickup_date, 'delivery_date', s.delivery_date, 'delivered_at', s.delivered_at,
    'history', (select jsonb_agg(jsonb_build_object('status', h.status, 'changed_at', h.changed_at) order by h.id)
                from public.shipment_status_history h where h.shipment_id = s.id))
  from public.shipments s where s.tracking_number = p_tracking_number
$$;

-- ---------------------------------------------------------- RLS and grants
do $$
declare t text;
begin
  foreach t in array array['leads', 'quotes', 'invoices'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "staff read" on public.%I for select to authenticated using ((select public.is_staff()))', t);
    execute format('create policy "staff insert" on public.%I for insert to authenticated with check ((select public.is_staff()))', t);
    execute format('create policy "staff update" on public.%I for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()))', t);
    execute format('create policy "admin delete" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;
alter table public.company_settings enable row level security;
create policy "staff read" on public.company_settings for select to authenticated using ((select public.is_staff()));
create policy "admin update" on public.company_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
alter table public.invoice_counters enable row level security; -- no policy: nobody can touch it directly

revoke all on public.leads, public.quotes, public.invoices, public.company_settings, public.invoice_counters, public.invoice_list from anon, authenticated;
grant select, insert, update, delete on public.leads to authenticated;
grant select, delete on public.quotes, public.invoices to authenticated;
-- Only these columns can be written. Numbers, tax totals and the shipment link are set by the database.
grant insert (lead_id, customer_id, origin, destination, vehicle_type, distance_km, weight_kg, price, pickup_date, delivery_date, valid_until, notes),
      update (lead_id, customer_id, origin, destination, vehicle_type, distance_km, weight_kg, price, pickup_date, delivery_date, valid_until, notes, status)
  on public.quotes to authenticated;
grant insert (customer_id, shipment_id, issue_date, due_date, description, taxable_amount, gst_rate, notes),
      update (due_date, description, taxable_amount, gst_rate, notes, paid_on)
  on public.invoices to authenticated;
grant select on public.invoice_list, public.company_settings to authenticated;
grant update (name, address, phone, email, gstin, state_code) on public.company_settings to authenticated;
grant usage on sequence public.quote_number_seq to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.pad4(bigint), public.convert_quote(uuid), public.track_shipment(text) to authenticated;
grant execute on function public.track_shipment(text) to anon;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
