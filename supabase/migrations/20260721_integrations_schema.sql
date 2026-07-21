-- Integrations foundation — see docs/integrations/CONTEXT.md.
-- franchise_id/location_id are integer to match the jwt_*_ids() RLS helpers;
-- order_id is bigint to match orders(order_id).

-- ── Connections (franchise × provider) ────────────────────────────────────────
create table if not exists integration_connections (
  id                   integer generated always as identity primary key,
  franchise_id         integer not null references franchises(franchise_id) on delete cascade,
  provider             text    not null check (provider in ('square')),
  external_merchant_id text,
  access_token         text,          -- AES-256-GCM (stdlib crypto); written in Phase 2
  refresh_token        text,          -- AES-256-GCM
  token_expires_at     timestamptz,   -- drives refresh; a broken/expired token is derivable here
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (franchise_id, provider)
);

-- ── Location subscriptions (location × provider) ──────────────────────────────
create table if not exists location_integrations (
  id                   integer generated always as identity primary key,
  location_id          integer not null references locations(location_id) on delete cascade,
  provider             text    not null check (provider in ('square')),
  connection_id        integer not null references integration_connections(id) on delete cascade,
  external_location_id text    not null,
  enabled              boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (location_id, provider)
);

-- ── Per-order external mapping ────────────────────────────────────────────────
create table if not exists integration_orders (
  id                integer generated always as identity primary key,
  order_id          bigint  not null references orders(order_id) on delete cascade,
  provider          text    not null check (provider in ('square')),
  external_order_id text    not null,
  external_version  integer,          -- needed for cancel (Square UpdateOrder is version-checked)
  sync_status       text    not null default 'synced'
                      check (sync_status in ('synced', 'canceled')),
  synced_at         timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (order_id, provider)
);

create index if not exists integration_orders_external_idx
  on integration_orders (provider, external_order_id);

-- ── RLS ───────────────────────────────────────────────────────────────────────
-- connections hold secrets and integration_orders is a backend sync table:
-- both stay backend-only (service role bypasses RLS; no user policy = no user
-- access). location_integrations carries no secrets, so dashboard tokens may
-- read their own locations' rows; writes go through the backend.
alter table integration_connections enable row level security;
alter table integration_orders      enable row level security;
alter table location_integrations   enable row level security;

create policy location_integrations_read on location_integrations
  for select using (location_id = any (jwt_location_ids()));
