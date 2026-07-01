-- Replace device_health_v2 (never in production) with the canonical health table.
-- device_health (old) is left untouched until metric queries migrate in ZOR-280.

drop table if exists device_health_v2;

create table health (
  device_id         bigint primary key references devices(device_id) on delete cascade,
  platform          text not null check (platform in ('pos', 'kiosk', 'kitchen_display')),
  status            text not null check (status in ('healthy', 'degraded', 'unhealthy', 'offline')),
  last_heartbeat_at timestamptz,
  checks            jsonb not null default '{}'::jsonb,
  updated_at        timestamptz not null default now()
);

create index health_status_idx on health (status);
create index health_platform_idx on health (platform);

alter table health enable row level security;
-- ponytail: deny-by-default. service_role bypasses RLS. Open read policy for
-- authenticated developer users when the dev portal metric queries are wired.
