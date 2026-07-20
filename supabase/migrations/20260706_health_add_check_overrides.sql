-- Per-device check severity overrides, e.g. a viewing-tablet with no printer:
--   { "printer_connected": "info" }
-- Server-owned (NOT part of the device-authored `checks` blob); the heartbeat
-- upsert never touches this column. deriveHealthStatus reads override ?? default.
alter table health
  add column check_overrides jsonb not null default '{}'::jsonb;
