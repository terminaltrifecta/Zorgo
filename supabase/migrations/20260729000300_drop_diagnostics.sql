-- The POS diagnostics feature (20260426_pos_diagnostics.sql) never went live:
-- 7 runs, 19 commands, 6 orders, nothing written since 2026-04-29, and no UI
-- calls the endpoints. Dropping the tables closes three of the ten anon-writable
-- tables in audit finding C2 by removing them rather than fixing their grants.
--
-- main_service/src/routes/diagnostics.ts was the only remaining reader; it and
-- its server.ts registration are deleted on this branch, so the code and the
-- schema land together at the merge.

-- Dependency order, not alphabetical: diagnostic_orders has foreign keys into
-- both of the others, and diagnostic_commands into diagnostic_runs. The
-- original order failed 2BP01 the first time the branch ran it. Deliberately
-- not `cascade` — that would drop dependents this migration has not accounted
-- for rather than failing and saying so.
drop table if exists public.diagnostic_orders;
drop table if exists public.diagnostic_commands;
drop table if exists public.diagnostic_runs;
