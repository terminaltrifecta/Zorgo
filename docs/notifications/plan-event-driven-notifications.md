# Plan — Event-driven notification fan-out (branch `catering-v2`)

**Date:** 2026-08-06 · **Depends on:** `docs/handoffs/handoff-staff-sms-notifications.md` Parts 1–4c (done), Part 3 A2P (in review)

Goal: one place that says *"when a catering order is requested, email and text the subscribed
managers at `order.location_id`"* — and, later, *"when an order is refunded, email the customer"* —
with delivery that survives a crash, a restart, and a Stripe retry.

---

## The decision, in one paragraph

Do **not** build a parallel notification system. agent_service already has an event→handler
registry (`getSkillsByEvent` → pg-boss queue per skill) and already proves that a skill can send
email directly from `onTrigger` while returning `null` from `buildAlert`. What it lacks is a
durable transport, a single event vocabulary, and recipient resolution. Add those three things;
notifications become skills.

### What is already true (verified, do not re-derive)

- `emitZorgoEvent` (`agent_service/src/engine/registry.ts:27`) routes an event name to every skill
  whose `trigger.events` includes it, one pg-boss job per skill. **It is live**, reached from
  main_service via `notifyZorgoEvent` → `POST /internal/zorgo-events`.
- `catering_order.requested` / `.confirmed` / `.charge_failed` already exist
  (`zorgoEvents.ts:71-95`) and are already emitted from `lib/utils.ts:234`,
  `lib/cateringCharge.ts:68`, `lib/cateringCharge.ts:107`.
- `cateringBrief` already sends email + a PDF from `onTrigger` with its own `new Resend(...)`, and
  its `buildAlert` returns `null` on success (`cateringBrief/alert.ts`), raising a dashboard alert
  only when config is missing. `triggerWorker.ts:117` guards `if (alertPage)`.
- `build()` already supports nested namespaces — `define.ts:34`'s own self-check asserts
  `order.catering.placed`.
- `sendSms({ accountSid, to, body, messagingServiceSid?, from?, force? })` is already extracted
  (handoff 4a). `packages/zorgo/backend/messaging/sms.ts`.

### The three defects this plan fixes

1. **The agent-event transport silently drops.** `notifyZorgoEvent.ts:16` returns without trying if
   `AGENT_SERVICE_URL` or `ZORGO_INTERNAL_SERVICE_SECRET` is unset, then fire-and-forget `fetch`
   with a swallowed `.catch`. `emitZorgoEvent`'s `boss.send` (`registry.ts:42`) passes **no options
   at all** — pg-boss defaults to zero retries, and there is no `singletonKey`, so a Stripe retry of
   `setup_intent.succeeded` (which, unlike `charge.succeeded` at `webhook.ts:85`, has **no dedupe
   guard**) double-fires.
2. **Two event registries, one vocabulary.** `order.placed` is declared in both
   `log/events/order.ts` and `zorgoEvents.ts`, with `{orderId}` vs `{order_id}`, and emitted from
   `create-order.ts:92` and `:99` back to back.
3. **Nothing reads `user_settings`.** Recipients come only from
   `franchise_feature_config.catering.notification_emails` (`backendCateringUtils.ts:30`,
   `cateringBrief/trigger.ts:47`) — two hand-rolled copies of the same lookup.

---

## Phase 1 — Durable transport (no call sites change)

Prove pg-boss end to end while every event keeps its current name. Independently shippable.

| File | Change |
|---|---|
| `packages/zorgo/backend/messaging/messagingQueues.ts` | `AGENT_EVENTS: "agent-events"` — `startBoss()` creates it via `ALL_MESSAGING_QUEUES` |
| `packages/zorgo/backend/messaging/` (new `emitAgentEvent.ts`) | shared enqueue: `boss.send(AGENT_EVENTS, {eventName, franchiseId, locationId, payload}, {retryLimit: 3, retryBackoff: true, singletonKey, singletonSeconds: 3600})` |
| `main_service/lib/notifyZorgoEvent.ts` | body becomes `await emitAgentEvent(...)`. Keep the name and signature so the 8 call sites are untouched this phase. |
| `agent_service/src/engine/registry.ts` | `emitZorgoEvent` stays, but is now called by a queue consumer rather than the HTTP route |
| `agent_service/src/engine/triggerWorker.ts` | register a worker on `AGENT_EVENTS` that runs `getSkillsByEvent(eventName)` and calls `handleTriggerJob` per skill |

**Routing stays on the consumer side.** main_service enqueues a single job; agent_service resolves
which skills care. The registry stays next to the skills, and main_service never imports them.

`singletonKey` is `${eventName}:${payload.order_id ?? franchiseId}` — this is what kills the Stripe
double-fire without touching `webhook.ts`.

**`getBoss()` is lazy** (`boss.ts:20`), so services that never emit an actionable event never open a
pg-boss connection. Confirm gateway has `DATABASE_URL` before assuming otherwise.

**Verify:** emit `agent.test` from main_service, assert the `agentTest` skill fires. Then kill
agent_service, emit again, restart — the job must still run. That second half is the entire point of
the phase.

**Do not delete yet:** `/internal/zorgo-events` and its env vars. Phase 5.

---

## Phase 2 — One vocabulary

### 2a. Merge the registries into the descriptor tree

`packages/zorgo/universal/log/events/order.ts` — factor the shapes out, spread them into a nested
`catering` subtree so catering literally inherits every order action:

```ts
const orderShapes = {
  placed:    z.object({ orderId: z.number(), franchiseId: z.number(), locationId: z.number(), total: z.number(), itemCount: z.number().int() }),
  requested: z.object({ orderId: z.number(), franchiseId: z.number(), locationId: z.number() }),
  confirmed: z.object({ orderId: z.number(), franchiseId: z.number(), locationId: z.number(), via: z.enum(["pos","email_link","dashboard"]), userId: z.string().optional(), deviceId: z.number().optional() }),
  paid:      z.object({ orderId: z.number(), franchiseId: z.number(), locationId: z.number(), paymentMethod: z.string() }),
  completed: z.object({ orderId: z.number(), franchiseId: z.number(), locationId: z.number() }),
  canceled:  z.object({ orderId: z.number(), franchiseId: z.number(), locationId: z.number(), reason: z.string().nullable() }),
};

export const order = build("order", {
  ...orderShapes,
  failed: z.object({ /* unchanged */ }),
  realtime_disconnected: z.object({ /* unchanged */ }),
  confirmation_email_sent: z.object({ /* unchanged */ }),
  catering: {
    ...orderShapes,
    charge_failed: z.object({ orderId: z.number(), franchiseId: z.number(), locationId: z.number(), chargeId: z.number() }),
  },
});
```

Adding an action both inherit is one line in `orderShapes`; a catering-only action is one line in
the subtree.

**`franchiseId` is required in the schema of every actionable descriptor, and that is load-bearing.**
`handleTriggerJob` (`triggerWorker.ts:69-73`) falls back to `getEnabledFranchises(skillId)` — *every
franchise on the platform* — when `franchiseId` is absent. `notifyZorgoEvent` takes it as a required
positional arg today; `backendEvent.info` reads ALS, which is frequently cold (`webhook.ts:107` has
to query the DB and call `backendEvent.context()` by hand to fill it). Requiring it in the zod schema
means `emit()`'s existing `safeParse` guard (`backend/log/index.ts:26-30`) rejects the call loudly
instead of fanning out platform-wide. ALS stays as enrichment for the log row only.

### 2b. `ACTIONABLE_EVENTS` replaces `ZorgoEventNameSchema`

```ts
// packages/zorgo/universal/log/events/index.ts
export const ACTIONABLE_EVENTS = new Set([
  order.placed.name, order.completed.name,
  order.catering.requested.name, order.catering.confirmed.name, order.catering.charge_failed.name,
  inventory.stock_changed.name, inventory.ingredient_added.name, inventory.component_added.name,
  agentTest.name,
]);
```

References descriptors, not strings, so a typo fails to compile. This is also the volume guard —
without it, `website.page_viewed` and `device.*` would each write a no-op pg-boss job.

Needs a new `log/events/inventory.ts` for the three inventory events migrating out of
`zorgoEvents.ts`.

### 2c. One emit call does both

In `createBackendLog`'s `emit` (`packages/zorgo/backend/log/index.ts`), after `safeParse` succeeds:
enqueue first if `ACTIONABLE_EVENTS.has(d.name)`, then insert the `events` row.

> **This reverses an earlier objection in this design discussion, deliberately.** Arming the logger
> with side effects is only safe because of the explicit allowlist: a `debug`/`warn` on a
> non-actionable descriptor can never enqueue anything, and the actual send happens three hops away
> in an agent_service worker. Without `ACTIONABLE_EVENTS` this would be the bad version.

Order matters: a failed `events` insert must never swallow the job. They are **not** atomic —
see Accepted risks.

### 2d. Call-site migration

| Site | From | To |
|---|---|---|
| `lib/utils.ts:234` | `notifyZorgoEvent("catering_order.requested", …)` | `event.info(order.catering.requested, …)` |
| `lib/cateringCharge.ts:107` | `notifyZorgoEvent("catering_order.confirmed", …)` | `event.info(order.catering.confirmed, …)` |
| `lib/cateringCharge.ts:68` | `notifyZorgoEvent("catering_order.charge_failed", …)` | `event.warn(order.catering.charge_failed, …)` |
| `create-order.ts:92` + `:99` | two emits, two shapes | one `event.info(order.placed, …)` |
| `webhook.ts:117` | `notifyZorgoEvent("order.completed", …)` | `event.info(order.completed, …)` |
| `inventory.ts:165,406,415`, `deduction.ts:64` | `notifyZorgoEvent("inventory.*", …)` | `event.info(inventory.*, …)` — snake_case → camelCase payloads |
| `webhook.ts:170` | `orderEvents.requested` (inside the `is_catering` branch) | `order.catering.requested` |
| `catering.ts:54`, `orders.ts:493` | `orderEvents.confirmed` | `order.catering.confirmed` where catering |

Skills reading these payloads change with them: `inventoryAlert` (currently commented out of the
registry at `registry.ts:17`) and `cateringBrief`.

**No data migration.** `catering_order.*` names never reach the `events` table — they only travel
the HTTP bridge into pg-boss. `order.placed` keeps its name, so `conversionMetrics.ts:102`,
`customerMetrics.ts:121`, `webhook.ts:102` and `utils.ts:1009` are untouched.

Also update `packages/zorgo/universal/components/OrderTable/OrderPreviewModal.tsx:30`, which maps
event names to display labels, with the new `order.catering.*` entries.

**Verify:** extend the existing `define.ts` self-check to assert `order.catering.requested.name`,
that `orderShapes` keys all appear under `catering`, and that every member of `ACTIONABLE_EVENTS`
resolves to a real descriptor.

---

## Phase 3 — Recipient resolution (pure addition, zero risk)

New: `packages/zorgo/backend/notifications/recipients.ts`

```ts
subscribersForLocation(locationId, franchiseId, supabase): Promise<Recipient[]>
// Recipient = { userId, email?, phone?, channels: ("email"|"sms")[] }
```

Rules, all already decided in the handoff — do not relitigate:

- Read `user_settings.settings.catering_notify.{email,sms}` — location_ids the user *wants*.
- **Intersect with the live `permissions` row** (`capabilities.ts:217`). A pref is a wish, not a
  grant; a grant can be narrowed after the pref was written.
- SMS additionally requires `sms_consent_status === "subscribed"`.
- **Phone comes from `auth.users.phone`, never a `public` mirror** — the OTP flow is the only writer,
  which is what makes it unforgeable. Service-role read.
- Union in `franchise_feature_config.catering.notification_emails` filtered by
  `location_id == null || === order.location_id`. These have no `user_id`, so they are **email-only
  and consent-less** — legacy config, not subscribers. Dedupe by email address.

Transports in `packages/zorgo/backend/notifications/`: a thin `sendNotificationEmail` (Resend,
batched `to: [...]` per the chosen design) and reuse of `sendSms` with the **master**
`TWILIO_ACCOUNT_SID` + `TWILIO_MESSAGING_SERVICE_SID` (handoff 4b).

**Boundary to record in `docs/notifications/CONTEXT.md` as part of this phase** — there are already
three notification-ish paths and this must not become a fourth without a stated line:

> **`alerts/`** — one message, one known destination, in-app or Slack. No recipient resolution.
> **`notifications/`** — resolve humans → their channels → consent → transport. Owns email and SMS.

`AgentAlertChannel` stays `tech|pos|both|dev_portal|slack`. **Email and SMS are not added to it** —
it is a DB column on `agent_alerts.channel` meaning *which dashboard audience sees this row*, and a
text message is not an audience.

**Verify:** unit test on the intersection logic with fixtures — pref for locations `[1,2]` + grant
for `[2]` yields only `2`; `sms_consent_status: "unsubscribed"` drops the sms channel but keeps
email; a legacy config email with no user survives with `channels: ["email"]`.

---

## Phase 4 — The skills (highest blast radius)

### 4a. `alwaysOn` skills

`SkillDefinition` gains `alwaysOn?: true`. In `handleTriggerJob`, an `alwaysOn` skill skips the
`agent_skill_config` lookup and runs with `{}`. Nearly free —
`getFranchiseConfigsForEvent` (`triggerWorker.ts:43-59`) already defaults to running with empty
config when no row exists; only an explicit `enabled: false` stops it today.

Customer order receipts are a transactional obligation, not a feature a franchise toggles.

### 4b. `orderNotifications` skill (new)

```
agent_service/src/skills/orderNotifications/{skill,trigger,alert}.ts
```

- `alwaysOn: true`, `channel: "tech"` (only used for the failure alert)
- `trigger.events`: `order.catering.requested`, `order.catering.confirmed`, `order.placed`,
  `order.completed`
- `onTrigger` switches on `invokedBy.eventName` and covers the four flows agreed:
  1. `order.catering.requested` → staff at `locationId`: email **and** SMS (opted-in only)
  2. `order.catering.confirmed` → staff at `locationId`: email and SMS
  3. `order.placed` → customer: order confirmation email
  4. `order.catering.confirmed` → customer: catering confirmed email
- `buildAlert` returns `null` on success; returns an `AlertPage` when there were **no recipients**,
  Twilio rejected, or Resend failed — so a delivery failure surfaces in the dashboard instead of
  dying in a log. This is the `cateringBrief` pattern, already proven.

Moves in: `sendOrderConfirmation` (`main_service/lib/utils.ts:549`), `sendCateringOrderEmails` and
`sendCateringConfirmedEmail` (`packages/zorgo/backend/backendCateringUtils.ts`). The templates and
`generateCateringOrderPdf` stay in `@zorgo/backend` and are imported — `background_workers` and
`agent_service` both already resolve `@react-email/render` and `@react-pdf/renderer` transitively
through `@zorgo`, so **no new dependency**.

`sendOrderConfirmation` currently takes a `Charge` object the event payload does not carry. The
skill re-fetches by `orderId` — which is what `webhook.ts:172` already does anyway (`getOrder` a
second time, because `fetchOrder` omits `item_components` needed for the PDF). That double-fetch
moves into the skill and `webhook.ts` gets shorter.

### 4c. `cateringBrief` → event-triggered

`trigger.events: ["order.catering.requested"]` alongside its existing `cron`. Its `onTrigger`
already branches on `invokedBy.type === "cron"` (`trigger.ts:81`), so the per-order path slots in.
Replace its hand-rolled recipient lookup (`trigger.ts:47`) and its own `new Resend(...)`
(`trigger.ts:23`) with `subscribersForLocation` and the shared transport.

Its description already claims *"Sends a catering order brief (with PDF) to the franchise when a new
catering order is placed"* — this makes that true.

**Decide during implementation, flag if it goes the other way:** if the per-order staff brief lives
in `cateringBrief`, `orderNotifications` must not also send it for
`order.catering.requested`. Split as *cateringBrief owns the staff brief + PDF; orderNotifications
owns customer emails and the SMS half*, or fold cateringBrief's per-order path into
`orderNotifications` entirely and leave cateringBrief cron-only. **The one thing that must not
happen is both sending on the same event.**

**Verify:** the staff catering path end to end on the branch project — one requested order produces
exactly one staff email, one SMS per opted-in manager, and one customer email. Re-deliver the same
Stripe webhook and assert nothing sends twice.

---

## Phase 5 — Cleanup

- Delete `notifyZorgoEvent.ts`, `agent_service/src/routes/internal.ts`'s `/zorgo-events` handler,
  and `zorgoEvents.ts`.
- Drop `ZORGO_INTERNAL_SERVICE_SECRET` and `AGENT_SERVICE_URL` **only after** confirming nothing else
  uses them — `main_service/src/health.ts:56` reads `AGENT_SERVICE_URL` for a healthcheck and should
  keep it.
- Delete `backendCateringUtils.ts`'s send functions and the `console.log` debug block at
  `backendCateringUtils.ts:42-55`.
- Keep `TWILIO_ACCOUNT_SID` / `TWILIO_MESSAGING_SERVICE_SID` in
  `background_workers/src/health.ts` — handoff 4b left them flagged for removal *"unless 4d ends up
  sending staff alerts from a worker."* It does now.

---

## Accepted risks

- **The `events` insert and the enqueue are not atomic**, and neither is the enqueue atomic with the
  order write above it. `boss.send()` runs on its own connection. Dying in between still loses the
  notification — the window narrows from "the whole send" to microseconds, but it is not zero. A
  true transactional outbox needs the enqueue on the same pg connection as the order write, which
  Supabase-client writes cannot do. Mark with a `ponytail:` comment naming the ceiling; do not build
  it.
- **Customer receipts now depend on agent_service being up.** pg-boss persists the job, so a down
  agent_service means delayed, not lost — but a transactional customer email moves onto a separate
  Railway service's uptime.
- **No throttle.** A location with 40 orders in an hour texts its managers 40 times. Twilio long
  codes are ~1 msg/sec; batched email is one Resend call per event regardless of recipient count.
  Revisit only if it actually bites.
- **SMS cannot ship until A2P 10DLC clears** (handoff Part 3, in review). Both services report
  `degraded` until `TWILIO_MESSAGING_SERVICE_SID` is set. Build and merge the email half; the SMS
  half is gated on the Messaging Service existing.

## Out of scope, flagged not fixed

- `triggerWorker.ts:101` still calls `trackServerInteraction`, the deprecated `interactions` writer
  the logging handoff says to neuter.
- `notifications.manage_self` (`capabilities.ts:60`) is granted to four roles and enforced nowhere
  (handoff 4f). Decide when the preferences endpoint is built (4e).
- `packages/zorgo/universal/store/logDiagnostics.ts(1,44): TS2307` is pre-existing on this branch.
- agent_service's `alertManager.ts` still inserts into `agent_alerts` directly instead of going
  through `alerts/sendAlert` (`docs/notifications/CONTEXT.md` records this).

## Review checkpoints

Grouped by blast radius, not ticket count:

1. **After Phase 1** — transport swapped, zero behavior change. Verifiable in isolation.
2. **After Phase 2** — vocabulary merged, all call sites moved. Nothing new sends yet.
3. **After Phase 4** — first real change to customer-facing email. The one that needs eyes.

Phase 3 folds into checkpoint 2 (pure addition), Phase 5 into checkpoint 3.
