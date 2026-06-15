alter table public.locations
  add column if not exists email text null;
