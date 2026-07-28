-- Sales-v3 course correction: internal-only alerts (sales research, dev_portal/slack
-- channels) have no franchise_id. Was previously forced through a franchiseId=0
-- sentinel. See docs/adr/0007-batch-commit-ownership-and-join.md ("Update" section)
-- and docs/notifications/CONTEXT.md.
--
-- No DB-level check constraint exists on `channel` (validated app-side via
-- AgentAlertChannelSchema in packages/zorgo/universal/agentSchemas.ts, which now
-- includes "slack") — nothing to change there.

alter table public.agent_alerts
  alter column franchise_id drop not null;
