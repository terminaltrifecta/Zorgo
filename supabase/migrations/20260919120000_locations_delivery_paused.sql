alter table public.locations
  add column delivery_paused boolean not null default false;
