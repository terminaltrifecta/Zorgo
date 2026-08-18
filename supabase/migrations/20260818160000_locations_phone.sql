-- Sites had no phone to show for a store: `locations` carried address, hours and
-- coordinates but no number, so every ordering site hardcoded one or omitted it.
-- Free-text rather than E.164 — these are entered by franchise staff in the
-- dashboard and displayed as typed, never dialed programmatically.
alter table public.locations
add column if not exists phone text;

comment on column public.locations.phone is 'Public storefront phone number, as entered. Display only.';
