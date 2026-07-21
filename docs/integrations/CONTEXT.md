# Integrations

Mirroring Zorgo orders into third-party POS/display systems that a franchise already runs. **Square** is the first (and only) integration; the design is generic so Clover/Toast can slot in as new adapters without touching order code. An integration is a **dumb display target** — Zorgo stays the source of truth, Stripe keeps the money, and the integration only shows the orders we push and echoes back when its staff mark one done.

Spans `apps/zorgo_site` (the connect/mapping UI), `apps/zorgo_backend/services/main_service` (dispatch seam, adapters, OAuth + webhook routes), `apps/zorgo_backend/services/background_workers` (the dispatch worker), pg-boss (existing queue infra, no new poller), and three `integration_*` tables. It does **not** live in `agent_service` — a push is not intelligence.

## Language

**Integration**:
A third-party system Zorgo mirrors orders into. One-way push + terminal-status echo, never a payment processor, never authoritative. Providers today: `square`.
_Avoid_: "sync" (implies bidirectional truth — it isn't), "POS" (Square is the restaurant's POS; ours is Zorgo POS).

**Connection** (`integration_connections`):
A franchise's OAuth link to a provider — encrypted tokens + external merchant id. One row per franchise×provider, because Square OAuth is per-merchant. Token refresh happens here, once, not per location.

**Location subscription** (`location_integrations`):
Which Zorgo locations mirror to which provider, the external location id, and an enabled flag. One row per location×provider. This is the only thing order code consults: "which integrations are on for this order's location."

**Integration order** (`integration_orders`):
The per-order mapping to its external counterpart — `external_order_id`, `external_version`, sync status. Load-bearing for four things: inbound webhook resolution, the double-create guard, cancel, and (future) update.
_Avoid_: "square_orders" — it is provider-generic, not Square-specific.

**Dispatch**:
The trigger seam. `dispatchIntegrations(orderId, event)` is called at the authoritative server-side moment an order changes, reads `location_integrations`, and enqueues one pg-boss job per subscribed provider. One generic worker resolves the adapter and runs the action — the worker never knows what "square" is.

**Adapter / port**:
Each provider implements the `OrderIntegration` port (`pushOrder`, `cancelOrder`, `parseWebhook`, `verifySignature`, `refreshAuth`) in its own folder; a registry maps provider → adapter. Adding a provider is a new adapter + enum value — no change to order code, dispatch, or the webhook route.

## Decisions (locked)

- **Role**: one-way Zorgo→provider push + terminal-status echo back. Stripe owns all money; the integration never touches payment.
- **Push scope**: every order at a connected location (D8).
- **Trigger**: the two authoritative `order.paid` emissions — card (`handleChargeSucceeded`) and cash (`cash-charge`) — plus the cancel path. Catering needs no special trigger: confirmation *is* an off-session charge, so it rides `handleChargeSucceeded`.
- **Fulfillment**: ad-hoc line items (no catalog sync). Scheduled/catering → `PickupDetails.schedule_type = SCHEDULED` + `pickup_at`; the provider hold-fires the ticket (confirmed in Phase 0).
- **v1 lifecycle**: create + cancel. Item edits (UPDATE) are deferred — they're the only case that needs a monotonic discriminator, and `revision` is dead (use `updated_at` when we get there).
- **Conflict (D9)**: the provider wins only on terminal states (completed/canceled); Zorgo owns every other status.
- **Idempotency**: `${event}:${orderId}` as both the pg-boss `singletonKey` and the provider idempotency key; `integration_orders` is the hard double-create guard. No `revision`.
- **Job shape**: `{ provider, event, payload }`, where `payload` is the typed `log/events` schema for that event. The worker always re-fetches the order for current state; the payload carries only event context (e.g. a cancel `reason`).
- **Failure surface**: emit `integration.failed({ orderId, provider, reason })` — `extractOrderId` lifts it onto the order's timeline automatically, and the dev portal reads it by event name. Success emits `integration.pushed` for a clean track record.
- **UI**: an "Integrations" directory on the franchise in `zorgo_site`, with a "Square" entry rendered like a Location. Rep-facing for now; self-serve later reuses the same backend.

## Build phases

Each phase stops at a checkpoint you can actually exercise.

- **Phase 0 — Sandbox probe** (throwaway, no gate): hardcoded sandbox token, push one `SCHEDULED` order with `pickup_at`, confirm hold-fire + fulfillment webhook. The only unverified assumption; validate before building on it.
- **Phase 1 — Foundations & contracts** → *review: schema + type shapes.* The 3 migrations, `IntegrationProvider` enum, `integration.pushed/failed` event descriptors, `IntegrationJob` + `OrderIntegration` types. No behavior.
- **Phase 2 — Connection (UI + its backend)** → *review: connect a sandbox Square in zorgo_site, map a location, it persists.* OAuth connect/callback, token storage, Square-locations fetch, mapping API, and the integrations page.
- **Phase 3 — Dispatch / routing** → *review: paid order at a connected location appears on Square; cancel removes it; a failure shows on the order timeline.* Trigger calls, pg-boss queue + worker, Square adapter `pushOrder`/`cancelOrder`, `integration_orders` writes, idempotency guards.
- **Phase 4 — Inbound status + triage** → *review: mark-done on Square reflects in Zorgo.* Webhook receiver + signature verify + `parseWebhook` + D9 echo, token-refresh job. Then a triage of deferred items (UPDATE propagation, alerting, self-serve UI).
