-- Per-location delivery pause, flipped by staff from the POS (Settings → Store
-- Status) alongside force_close. Kept separate from franchise_feature_config's
-- `does_deliver`: that switch says whether the franchise delivers at all, this one
-- says whether this location is taking delivery orders right now — so the POS can
-- hide the control entirely for franchises that don't deliver.
--
-- Written only through main_service PATCH /locations/:id/status (service role),
-- so no policy changes. Readers that select("*") pick it up automatically; until
-- this runs they see undefined, which every caller treats as "not paused".
alter table public.locations
	add column if not exists delivery_paused boolean not null default false;
