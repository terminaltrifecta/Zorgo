-- The second half of sequence step 4. This was merge-gated on
-- main_service/src/routes/diagnostics.ts, whose line 99 did
-- `.select("location_id")` against this table — PostgREST 500s on a dropped
-- column. That route is deleted on this branch, so the gate is gone and this
-- migration merges with the rest. 20260729000300_drop_diagnostics.sql, which
-- drops the tables the same route read, came out of the archive for the same
-- reason.
--
-- Everything else already moved to location_ids in
-- 20260728230000_permissions_per_franchise.sql, which drops the three objects
-- that depend on this column (the permissions_scoped view and the
-- device_settings_staff / location_tables policies). Ordering matters: the
-- pre-rename filenames sorted this migration first and it failed 2BP01.

alter table public.permissions drop column location_id;
