-- The merge-gated half of sequence step 4. Safe on the catering-v2 branch
-- database — nothing serves it — but it must not reach production until
-- main_service/src/routes/diagnostics.ts is deleted: line 99 still does
-- `.select("location_id")` against this table and PostgREST 500s on a dropped
-- column. Pull this file back out of migrations/ before the merge if that
-- deletion has not landed. It goes in with C2's archived
-- 20260727_drop_diagnostics.sql — same gate, same unit of work.
--
-- Everything else already moved to location_ids in
-- 20260728230000_permissions_per_franchise.sql, which drops the three objects
-- that depend on this column (the permissions_scoped view and the
-- device_settings_staff / location_tables policies). Ordering matters: the
-- pre-rename filenames sorted this migration first and it failed 2BP01.

alter table public.permissions drop column location_id;
