-- docs/authorization-audit.md §7: anon and authenticated hold TRUNCATE, TRIGGER
-- and REFERENCES on every table in public. RLS does not apply to any of the
-- three — they are table-privilege checks only — so the verb that empties
-- orders, customers and permissions has never been covered by the mechanism the
-- whole model rests on.
--
-- The second statement is the one that matters. Supabase's bootstrap sets
-- ALTER DEFAULT PRIVILEGES ... GRANT ALL ON TABLES TO anon, authenticated
-- (20260728220927_remote_schema.sql:16427), so a plain revoke wears off at the
-- next create table in public.
--
-- CREATE on schema public comes from the pre-PG15 `GRANT ALL ON SCHEMA public
-- TO PUBLIC` (same dump, line 13887), which PUBLIC includes anon by. Together
-- with TRIGGER on every table it lets a role attach code to a table it does not
-- own, which then runs inside other roles' writes.
--
-- service_role keeps all three. PostgREST exposes none of them.

revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

alter default privileges for role postgres in schema public
	revoke truncate, trigger, references on tables from anon, authenticated;

revoke create on schema public from public;
