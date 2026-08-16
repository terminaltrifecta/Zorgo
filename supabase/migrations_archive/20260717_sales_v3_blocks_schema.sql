-- Applied manually via the Supabase website.
--
-- Sales-v3 foundation schema (ZOR-354): map-based block research.
-- See docs/sales/CONTEXT.md and docs/adr/0001-h3-for-sales-blocks.md,
-- 0002-batch-id-reuses-request-id.md, 0003-lead-location-map-layering.md.
--
-- All changes here are additive/nullable except `batch_id`, which every ADR
-- and the app contract requires to be NOT NULL (stamped from the gateway's
-- x-request-id on every write). Existing `leads` rows are backfilled with a
-- synthetic random uuid so the NOT NULL constraint can be added without a
-- separate backfill migration; the DEFAULT is then dropped so future inserts
-- must supply a real batch_id from application code.

-- ── leads: map + block + batch columns ──────────────────────────────────────
ALTER TABLE public.leads
	ADD COLUMN IF NOT EXISTS lat double precision,
	ADD COLUMN IF NOT EXISTS lng double precision,
	ADD COLUMN IF NOT EXISTS block_id text,
	ADD COLUMN IF NOT EXISTS franchise_id integer REFERENCES public.franchises(franchise_id) ON DELETE SET NULL;

ALTER TABLE public.leads
	ADD COLUMN IF NOT EXISTS batch_id uuid NOT NULL DEFAULT gen_random_uuid();

ALTER TABLE public.leads
	ALTER COLUMN batch_id DROP DEFAULT;

CREATE INDEX IF NOT EXISTS leads_block_id_idx ON public.leads (block_id);
CREATE INDEX IF NOT EXISTS leads_batch_id_idx ON public.leads (batch_id);
CREATE INDEX IF NOT EXISTS leads_franchise_id_idx ON public.leads (franchise_id);

-- ── locations: map coordinates ──────────────────────────────────────────────
-- Nullable, no backfill — existing locations render on the map once populated
-- manually. See ADR-0003.
ALTER TABLE public.locations
	ADD COLUMN IF NOT EXISTS lat double precision,
	ADD COLUMN IF NOT EXISTS lng double precision;

-- ── sales_blocks: one row per H3 (res 8) cell queued for research ──────────
-- `id` is the H3 cell string itself — no surrogate key, see ADR-0001. A block
-- only gets a row once queued; deriving "which block is this point in" never
-- requires a lookup.
CREATE TABLE IF NOT EXISTS public.sales_blocks (
	id text PRIMARY KEY,
	status text,
	researched_at timestamptz,
	filter_version integer,
	batch_id uuid NOT NULL
);

CREATE INDEX IF NOT EXISTS sales_blocks_batch_id_idx ON public.sales_blocks (batch_id);

-- ── RLS ──────────────────────────────────────────────────────────────────────
-- `leads` and `locations` have no RLS policies in this migration history:
-- both are only ever accessed via the backend's service-role Supabase client
-- (createBackendSupabase in packages/zorgo/backend/supabase.ts), which bypasses
-- RLS entirely. There is no authenticated/anon policy model on either table to
-- mirror. Leaving `sales_blocks` without RLS policies matches that existing
-- access model exactly — the same service-role client will read/write it from
-- agent_service/main_service. If a future ticket exposes leads/locations (and
-- therefore sales_blocks) to a non-service-role client, policies should be
-- added to all three tables together at that point, not invented here alone.
