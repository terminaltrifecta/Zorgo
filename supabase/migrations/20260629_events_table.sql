-- Logging v2 foundation: structured event log + per-device health upsert table.
-- Coexists with legacy `interactions` and `device_health` until chunk 7 cutover.

create table events (
  id           bigserial primary key,
  created_at           timestamptz not null default now(),
  severity     text not null check (severity in ('debug','info','warn','error')),
  event_name   text not null,
  source       text not null,
  device_id    bigint references devices(device_id) on delete set null,
  session_id   uuid,
  request_id   uuid,
  franchise_id bigint,
  location_id  bigint,
  user_id      uuid,
  payload      jsonb not null default '{}'::jsonb,
  stack_trace  text
);

create index events_device_created_at_idx     on events (device_id, created_at desc);
create index events_errors_idx        on events (created_at desc) where severity = 'error';
create index events_franchise_loc_idx on events (franchise_id, location_id, created_at desc);
create index events_name_created_at_idx       on events (event_name, created_at desc);
create index events_request_id_idx             on events (request_id) where request_id is not null;

alter table events enable row level security;
-- ponytail: deny-by-default. service_role bypasses RLS; reads go through backend metric API.
-- Open select/insert policies for authenticated roles when client surfaces need direct access.

create table device_health_v2 (
  device_id          bigint primary key references devices(device_id) on delete cascade,
  status             text not null check (status in ('healthy','degraded','unhealthy','offline')),
  last_heartbeat_at  timestamptz,
  last_check_results jsonb not null default '{}'::jsonb,
  updated_at         timestamptz not null default now()
);

alter table device_health_v2 enable row level security;
-- ponytail: deny-by-default. service_role bypasses.
