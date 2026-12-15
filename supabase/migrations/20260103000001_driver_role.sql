-- Phase 3, part 1. Postgres cannot use a new enum value in the same
-- transaction that adds it, so this line has its own migration file.
alter type public.app_role add value 'driver';
