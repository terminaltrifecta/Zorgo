-- Lifecycle status for a location. Nullable; null is treated as active.
-- "permanently_closed" hides the location from the customer website entirely.
create type location_status as enum ('active', 'temporarily_closed', 'permanently_closed');

alter table public.locations
	add column status location_status DEFAULT 'active';