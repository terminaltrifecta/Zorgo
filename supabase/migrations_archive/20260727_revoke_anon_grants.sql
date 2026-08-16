-- Audit finding C2: these ten tables have RLS disabled and grant `anon` full
-- read/write. The anon key ships in every bundle (universal/constants.ts), so
-- anyone on the internet could read and rewrite them.
--
-- The escalation path that makes this urgent: device_activation_requests
-- .device_secret_hash is copied verbatim into devices.auth_secret_hash by
-- /activate/approve, so rewriting a pending request hands the attacker a valid
-- device credential once staff approve the pairing normally.
--
-- Safe to revoke: `authenticated` already holds identical grants on all ten
-- (verified against the live database), and every client credential — device,
-- site and dashboard tokens alike — carries role: "authenticated". No client
-- reads these tables as anon: the activation flow goes through the gateway's
-- public /device-auth/activate/* routes, which write with the service key.
--
-- This does not give the tables tenant isolation. With RLS off, `authenticated`
-- still sees every franchise's rows. That is the existing behaviour and is
-- addressed separately; this migration only closes the unauthenticated hole.

-- device_activation_requests: pairing does not need anon. An unprovisioned POS
-- has no credential, so it calls the gateway's public /device-auth/activate/*
-- routes and main_service writes the row with the service key. No client reads
-- or writes this table directly (verified: every reference is server-side).
--
-- device_health: superseded by `health`. 99% of recent rows are the pg_cron job
-- mark_offline_devices(), which runs as postgres and ignores grants entirely;
-- the rest come from one device on a build older than this repo. Current KDS
-- reports through apiFetch("/device-health") into `health`.
--
-- diagnostic_* are dropped outright in 20260727_drop_diagnostics.sql.

revoke all on table
	public.inventory_transactions,
	public.device_activation_requests,
	public.drawer_sessions,
	public.usage_vectors,
	public.item_servings_transactions,
	public.serving_size_transactions,
	public.device_health
from anon;
