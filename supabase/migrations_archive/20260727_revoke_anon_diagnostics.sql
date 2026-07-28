-- The last three tables of audit finding C2. 20260727_revoke_anon_grants.sql
-- covered the other seven; these were left out because 20260727_drop_diagnostics.sql
-- removes them entirely — but that drop is gated on deleting
-- main_service/src/routes/diagnostics.ts, which cannot ship until catering-v2
-- merges to main. Until then they stay world-readable and world-writable for no
-- reason.
--
-- Revoking is safe now and independent of that merge: diagnostics.ts reads them
-- through createBackendSupabase (service role, bypasses grants), and no client
-- references these tables at all. The drop migration remains the real cleanup.

revoke all on table
	public.diagnostic_runs,
	public.diagnostic_orders,
	public.diagnostic_commands
from anon;
