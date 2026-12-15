-- Demo data for your own computer. NEVER run this on an online project:
-- the passwords below are public.
-- "npm run db:reset" runs the migrations and then this file.

-- ------------------------------------------------------------------ users
create function pg_temp.demo_user(p_id uuid, p_email text, p_name text, p_role public.app_role) returns void
language plpgsql as $$
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt('Demo@12345', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', p_name), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), p_id, p_id::text, 'email', jsonb_build_object('sub', p_id::text, 'email', p_email), now(), now(), now());
  update public.profiles set role = p_role where id = p_id;
end $$;

select pg_temp.demo_user('11111111-1111-4111-8111-111111111111', 'admin@example.com', 'Asha Admin', 'admin');
select pg_temp.demo_user('22222222-2222-4222-8222-222222222222', 'staff@example.com', 'Sunil Staff', 'staff');

-- -------------------------------------------------- customers and fleet
insert into public.customers (id, company, contact_name, phone, email, address, notes) values
  ('a0000000-0000-4000-8000-000000000001', 'Sahyadri Textiles', 'Meera Kulkarni', '+912025550101', 'meera@sahyadri.example', 'Plot 14, Bhosari MIDC, Pune', 'Calls before every pickup'),
  ('a0000000-0000-4000-8000-000000000002', 'Konkan Foods', 'Imran Shaikh', '+912225550102', 'imran@konkanfoods.example', 'Sector 19, Vashi, Navi Mumbai', 'Needs a covered vehicle'),
  ('a0000000-0000-4000-8000-000000000003', 'Deccan Auto Parts', 'Ravi Teja', '+914025550103', 'ravi@deccanauto.example', 'Balanagar, Hyderabad', null),
  ('a0000000-0000-4000-8000-000000000004', 'Aravalli Ceramics', 'Pooja Sharma', '+917925550104', 'pooja@aravalli.example', 'GIDC Estate, Ahmedabad', 'Fragile goods');

insert into public.drivers (id, name, phone, license_number, availability) values
  ('b0000000-0000-4000-8000-000000000001', 'Ganesh Pawar', '+919000000001', 'MH1220150001234', 'available'),
  ('b0000000-0000-4000-8000-000000000002', 'Harpreet Singh', '+919000000002', 'PB1020170004321', 'available'),
  ('b0000000-0000-4000-8000-000000000003', 'Manoj Yadav', '+919000000003', 'UP3220120007788', 'off_duty');

insert into public.vehicles (id, vehicle_number, vehicle_type, capacity_kg, availability) values
  ('c0000000-0000-4000-8000-000000000001', 'MH12AB1234', 'truck', 9000, 'available'),
  ('c0000000-0000-4000-8000-000000000002', 'MH14CD5678', 'lcv', 2500, 'available'),
  ('c0000000-0000-4000-8000-000000000003', 'GJ01EF9012', 'trailer', 25000, 'available');

-- -------------------------------------------------------------- shipments
-- Dates are relative to today, so the dashboard always has something to show.
insert into public.shipments (id, customer_id, origin, destination, carrier, driver_id, vehicle_id, pickup_date, delivery_date, weight_kg, price) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Pune', 'Mumbai', null, 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', app_today() - 4, app_today() - 2, 4200, 18500),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', 'Navi Mumbai', 'Nashik', null, 'b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', app_today() - 1, app_today() + 1, 1800, 11200),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003', 'Hyderabad', 'Bengaluru', 'Southline Carriers', null, null, app_today() + 1, app_today() + 3, 7600, 42000),
  ('d0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000004', 'Ahmedabad', 'Jaipur', null, 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000003', app_today() + 2, app_today() + 5, 15000, 56500),
  ('d0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000001', 'Pune', 'Surat', null, null, null, app_today(), app_today() + 2, 900, 9800);

-- Move them along one step at a time, the same way the app does.
select public.set_shipment_status('d0000000-0000-4000-8000-000000000001', 'picked_up', 'Loaded at gate 2');
select public.set_shipment_status('d0000000-0000-4000-8000-000000000001', 'in_transit');
select public.set_shipment_status('d0000000-0000-4000-8000-000000000001', 'delivered', 'Received by store manager');
select public.set_shipment_status('d0000000-0000-4000-8000-000000000002', 'picked_up');
select public.set_shipment_status('d0000000-0000-4000-8000-000000000002', 'in_transit');
select public.set_shipment_status('d0000000-0000-4000-8000-000000000005', 'cancelled', 'Customer changed the plan');

-- --------------------------------------------- phase 2: company, sales, invoices
-- These GSTINs have the right shape but are made up.
update public.company_settings set name = 'Westline Logistics', address = 'Office 5, Transport Nagar, Pune 411026',
  phone = '+912025550100', email = 'accounts@westline.example', gstin = '27ABCDE1234F1Z5';
update public.customers set gstin = '27PQRSX5678K1Z2' where company = 'Sahyadri Textiles';
update public.customers set state_code = '27' where company = 'Konkan Foods';
update public.customers set gstin = '36LMNOP4321Q1Z9' where company = 'Deccan Auto Parts';
update public.customers set state_code = '24' where company = 'Aravalli Ceramics';

insert into public.leads (id, company, contact_name, phone, email, source, next_follow_up, notes) values
  ('e0000000-0000-4000-8000-000000000001', 'Nilgiri Tea Traders', 'Lakshmi Iyer', '+914235550201', 'lakshmi@nilgiritea.example', 'Website', app_today(), 'Wants a monthly contract'),
  ('e0000000-0000-4000-8000-000000000002', 'Vidarbha Steel', 'Amit Deshmukh', '+917125550202', 'amit@vidarbhasteel.example', 'Phone call', app_today() - 2, null),
  ('e0000000-0000-4000-8000-000000000003', 'Malwa Pharma', 'Nisha Jain', '+917315550203', null, 'Referral', app_today() + 3, 'Temperature matters');

insert into public.quotes (id, lead_id, origin, destination, vehicle_type, distance_km, weight_kg, price, pickup_date, delivery_date, valid_until) values
  ('f0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000002', 'Nagpur', 'Pune', 'trailer', 715, 18000, 64000, app_today() + 4, app_today() + 6, app_today() + 10),
  ('f0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000003', 'Indore', 'Mumbai', 'lcv', 585, 1400, 21500, app_today() + 2, app_today() + 4, app_today() + 7);
update public.quotes set status = 'sent';
update public.quotes set status = 'accepted' where id = 'f0000000-0000-4000-8000-000000000002';

insert into public.invoices (customer_id, shipment_id, issue_date, due_date, description, taxable_amount, gst_rate) values
  ('a0000000-0000-4000-8000-000000000003', null, app_today() - 40, app_today() - 10, 'Transport Hyderabad to Chennai', 36000, 18),
  ('a0000000-0000-4000-8000-000000000004', null, app_today() - 20, app_today() - 5, 'Transport Ahmedabad to Udaipur', 27500, 5),
  ('a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', app_today(), app_today() + 15, 'Transport Pune to Mumbai', 18500, 18);
update public.invoices set paid_on = app_today() - 6 where description like '%Udaipur';

-- ------------------------------------------- phase 3: driver login, expiry, expenses
select pg_temp.demo_user('33333333-3333-4333-8333-333333333333', 'driver@example.com', 'Harpreet Singh', 'driver');
update public.drivers set user_id = '33333333-3333-4333-8333-333333333333', license_expiry = app_today() + 400 where name = 'Harpreet Singh';
update public.drivers set license_expiry = app_today() + 12 where name = 'Ganesh Pawar';
update public.drivers set license_expiry = app_today() - 3 where name = 'Manoj Yadav';
update public.vehicles set insurance_expiry = app_today() + 200, permit_expiry = app_today() + 21, puc_expiry = app_today() + 90 where vehicle_number = 'MH12AB1234';
update public.vehicles set insurance_expiry = app_today() - 1, permit_expiry = app_today() + 300, puc_expiry = app_today() + 45 where vehicle_number = 'MH14CD5678';

insert into public.expenses (shipment_id, category, amount, spent_on) values
  ('d0000000-0000-4000-8000-000000000001', 'fuel', 5200, app_today() - 3),
  ('d0000000-0000-4000-8000-000000000001', 'toll', 640, app_today() - 3),
  ('d0000000-0000-4000-8000-000000000002', 'fuel', 3100, app_today() - 1);
