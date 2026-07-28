-- The merge-gated half of sequence step 4. Do NOT apply until catering-v2 is on
-- main: main_service/src/routes/diagnostics.ts:99 still does
-- `.select("location_id")` against this table, and PostgREST 500s on a dropped
-- column. It goes in with the diagnostics deletion, alongside C2's
-- 20260727_drop_diagnostics.sql — same gate, same unit of work.
--
-- Everything else already moved to location_ids in
-- 20260728_permissions_per_franchise.sql; this column has had no reader and no
-- writer since that migration applied.

alter table public.permissions drop column location_id;
