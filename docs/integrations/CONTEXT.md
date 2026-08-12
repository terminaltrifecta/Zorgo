# Integrations

Mirroring Zorgo orders into third-party POS/display systems a franchise already runs. **Square** is the first (and only) provider; the design is generic so Clover/Toast slot in as new adapters without touching order code. An integration is a **dumb display target** — Zorgo stays the source of truth, Stripe keeps the money, and the integration only shows the orders we push and echoes back when its staff mark one done or canceled.

The engine is shared, in `@zorgo/backend`. `main_service` **emits** (at the paid/cancel moments) and serves the OAuth/status/webhook routes; `background_workers` **consumes** the heavy outbound jobs. pg-boss (Postgres-backed, existing infra) decouples the two — no new poller, no Square calls on the request path. Three `integration_*` tables hold the state. It does **not** live in `agent_service` — a push is not intelligence.

## Language

**Integration** — a third-party system Zorgo mirrors orders into. One-way push + terminal-status echo; never a payment processor, never authoritative. _Avoid_: "sync" (implies two-way truth), "POS" (Square is the restaurant's POS; ours is Zorgo POS).

**Connection** (`integration_connections`) — a franchise's OAuth link to a provider: encrypted tokens + external merchant id. One row per franchise×provider; token refresh happens here.

**Location subscription** (`location_integrations`) — which Zorgo locations mirror to which provider, the external location id, an enabled flag. One row per location×provider. The only thing the outbound path consults: "which integrations are on for this order's location."

**Integration order** (`integration_orders`) — the per-order mapping to its external counterpart: `external_order_id`, `external_version`, sync status. Load-bearing for webhook resolution, the double-create guard, and cancel. _Avoid_: "square_orders" — it's provider-generic.

**Action** — a typed function that is the entry point for one direction. **Outbound** (`mirrorOrder`, `retractOrder`) fans an order change out to every enabled provider. **Inbound** (`completeOrder`, `cancelOrder`) applies a provider's echo to our order. They live in separate files — the logic is unrelated and the two `cancel`s point opposite ways.

**Adapter** — a provider's implementation: outbound send functions (`mirror`, `retract`) that translate our order → the provider API, plus a `webhook` that verifies + parses inbound events. One folder per provider.

**Registry** — `provider (enum) → provider module`. The only runtime dispatch is on provider; the action is static.

## Architecture

**Outbound (us → providers).** A choke point calls a typed action, e.g. `mirrorOrder(orderId)`. Actions come from a factory:

```
defineOutboundAction(queue, handler) → producer fn
```

The factory owns the plumbing the author shouldn't see: it fans out (reads `location_integrations`, enqueues one message per enabled provider) and stashes the handler as a worker. The author writes only the handler — the per-provider send. `registerIntegrationWorkers()` binds every stashed worker; it runs in `background_workers`, never in `main_service`. All outbound work shares **one** queue and the `action` string on the message dispatches to its handler — one queue means one poller however many actions we add. Split an action onto its own queue only if it needs a different retry/concurrency profile. The worker's only runtime lookup is `registry[provider]`.

**Inbound (providers → us).** A provider's webhook verifies the signature, parses the event, resolves the external id to our `orderId`, and calls a canonical inbound action. Those apply the transition through the shared order-status services — the same `markKitchenDone` / `voidOrder` the POS/KDS use — enforcing D9 in one place.

**Shared floor.** `@zorgo/backend/orders/status.ts` holds the canonical order-status transitions, callable from routes and from queued contexts. It's the only thing the two directions share; there is no common "action" abstraction between them.

```
@zorgo/backend/
  orders/status.ts              markKitchenDone, voidOrder
  integrations/
    crypto.ts                   token encryption at rest (AES-256-GCM)
    connection.ts               activeAccessToken (decrypt + per-provider refresh)
    outbound.ts                 defineOutboundAction; the provider registry; mirrorOrder, retractOrder
    inbound.ts                  completeOrder, cancelOrder
    square/  client.ts · oauth.ts · adapter.ts · webhook.ts
main_service/src/integrations/routes.ts   OAuth · status · remote-locations · mapping · disconnect (+ webhook mount)
```

## Decisions (locked)

- **Role**: one-way push + terminal-status echo. Stripe owns all money.
- **Push scope**: every order at an enabled location (D8).
- **Trigger**: the two authoritative `order.paid` emissions — card (`handleChargeSucceeded`) and cash (`cash-charge`) — plus the cancel path. Catering rides `handleChargeSucceeded` (confirmation is an off-session charge).
- **Fulfillment**: ad-hoc line items (no catalog sync). Scheduled/catering → `PickupDetails.schedule_type = SCHEDULED` + `pickup_at`; the provider hold-fires the ticket (Phase 0 confirmed).
- **v1 lifecycle**: create + cancel. UPDATE (item edits) deferred — the one case needing a monotonic discriminator; `revision` is dead, use `updated_at` when we get there.
- **Conflict (D9)**: the provider wins only on terminal states (completed/canceled); Zorgo owns every other status. Terminal state only — **never money**. A provider cancel voids the order and leaves the charges alone; refunding stays an explicit Zorgo action, because an unattended tap on a provider's tablet must not be able to move a catering-sized amount.
- **Fulfillment scope**: every mirrored order goes out as `PICKUP`. Delivery is not modelled — `order.delivery_address` is dropped, so a location that actually delivers needs `delivery_details` added before it can be enabled.
- **Scheduling**: a requested time that has already passed still goes out as `SCHEDULED` with its original time. A late-confirmed catering order must show its real event time rather than firing ASAP.
- **Mirror trigger**: only a fully paid order. The body is built from settled charges and there is no UPDATE path, so a partial would stick on Square permanently.
- **Idempotency**: a stable provider idempotency key (`push:${orderId}`) — a retry returns the *same* external order — plus `unique(order_id, provider)` + upsert on `integration_orders`. No pending row, no state machine.
- **Direction split**: outbound actions fan out and queue; inbound actions apply synchronously. No shared contract; the shared floor is `orders/status`.
- **Placement**: engine in `@zorgo/backend`; `main_service` emits + serves routes + runs inbound; `background_workers` runs the outbound workers. pg-boss's Postgres queue is the seam.
- **Failure surface**: `integration.failed({ orderId, provider, reason })` — `extractOrderId` lifts it onto the order timeline; success emits `integration.pushed`.
- **Auth**: managing an integration requires the caller's own franchise or a rep (`portalRole`). The OAuth callback and webhook are public — the state token / HMAC signature are the trust.
- **UI**: an "Integrations" entry on the franchise in `zorgo_site`, Square rendered like a Location.

## Build phases

Each phase stops at a checkpoint you can exercise.

- **Phase 0 — Sandbox probe** (done, throwaway): pushed a `SCHEDULED` order with `pickup_at`, confirmed hold-fire + fulfillment webhook.
- **Phase 1 — Foundations** (done): the 3 tables, `IntegrationProvider`, `integration.pushed/failed` events.
- **Phase 2 — Connection** (done): OAuth connect/callback, encrypted token storage, `/status` (connection + mappings), `/remote-locations`, the mapping API, the integrations page.
- **Phase 3 — Outbound dispatch**: `defineOutboundAction` + `mirrorOrder`/`retractOrder` at the paid/cancel choke points, per-action queues, `registerIntegrationWorkers` in `background_workers`, Square adapter `mirror`/`retract`, `integration_orders` writes, idempotency, `pushed`/`failed`. → *review: a paid order at a connected location appears on Square; cancel removes it; a failure shows on the order timeline.*
- **Phase 4 — Inbound + triage**: `square/webhook.ts` (verify + parse) → `completeOrder`/`cancelOrder` → `orders/status` (D9), token-refresh job, then the deferred backlog (UPDATE propagation, alerting, self-serve UI). → *review: mark-done on Square reflects in Zorgo.*
