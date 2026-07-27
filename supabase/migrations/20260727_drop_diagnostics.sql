-- The POS diagnostics feature (20260426_pos_diagnostics.sql) never went live:
-- 7 runs, 19 commands, 6 orders, nothing written since 2026-04-29, and no UI
-- calls the endpoints. Dropping the tables closes three of the ten anon-writable
-- tables in audit finding C2 by removing them rather than fixing their grants.
--
-- Requires deleting main_service/src/routes/diagnostics.ts and its registration
-- in server.ts — the route is the only remaining reader.

drop table if exists public.diagnostic_commands;
drop table if exists public.diagnostic_orders;
drop table if exists public.diagnostic_runs;
