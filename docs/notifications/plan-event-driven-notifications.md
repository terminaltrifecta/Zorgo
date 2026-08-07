# Plan — Event-driven notification fan-out (branch `catering-v2`)

**Date:** 2026-08-06 · **Depends on:** `docs/handoffs/handoff-staff-sms-notifications.md` Parts 2/4a/4b/4c (done),
Part 1 (migration + schema written, auto-applied to the branch project on push, but **nothing reads it** — 4d/4e not
started), Part 3 A2P (in review)

> Service paths below are shortened. The real root is `apps/zorgo_backend/services/…` — *not* `api/…`, which is what
> `.claude/CLAUDE.md` still says.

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
- `build()` already supports nested namespaces — the self-check in
  `packages/zorgo/universal/log/define.ts` (sample at `:32-35`, assert at `:40`) asserts
  `order.catering.placed`. **Note the path: `log/define.ts`, not `log/events/define.ts`.**
- `sendSms({ accountSid, to, body, messagingServiceSid?, from?, force? })` is already extracted
  (handoff 4a). `packages/zorgo/backend/messaging/sms.ts`.
- agent_service declares `resend`, `@react-email/render`, `@react-pdf/renderer` and `react` as its
  own **direct** dependencies. No new dependency for Phase 4.

### The three defects this plan fixes

1. **The agent-event transport silently drops.** `notifyZorgoEvent.ts:16` returns without trying if
   `AGENT_SERVICE_URL` or `ZORGO_INTERNAL_SERVICE_SECRET` is unset, then fire-and-forget `fetch`
   with a swallowed `.catch`. That HTTP hop is the whole defect: an agent_service restart loses the
   event outright. `emitZorgoEvent`'s `boss.send` (`registry.ts:42`) also passes no options, but
   note pg-boss v12's `retryLimit` **defaults to 2, not 0** — the retry story is weak, not absent.
   The real hole is dedupe: no `singletonKey`, so a Stripe retry of `setup_intent.succeeded`
   (which, unlike `charge.succeeded` at `webhook.ts:86`, has **no dedupe guard**) double-fires.
2. **Two event registries, one vocabulary.** `order.placed` is declared in both
   `log/events/order.ts` and `zorgoEvents.ts`, with `{orderId}` vs `{order_id}`, and emitted from
   `create-order.ts:92` and `:99` back to back.
3. **Nothing reads `user_settings`.** Recipients come only from
   `franchise_feature_config.catering.notification_emails` (`backendCateringUtils.ts:30`,
   `cateringBrief/trigger.ts:47`) — two hand-rolled copies of the same lookup.

---

## Phase 1 — Durable transport (no call sites change)

> **DONE** — see `docs/handoffs/handoff-staff-sms-notifications.md` Part 5. The durability half of
> the manual check (kill agent_service, emit, restart) is still un-run.

Prove pg-boss end to end while every event keeps its current name. Independently shippable.

| File | Change |
|---|---|
| `packages/zorgo/backend/messaging/messagingQueues.ts` | `AGENT_EVENTS: "agent-events"` — `startBoss()` creates it via `ALL_MESSAGING_QUEUES` |
| `packages/zorgo/backend/messaging/` (new `emitAgentEvent.ts`) | shared enqueue: `boss.send(AGENT_EVENTS, {eventName, franchiseId, locationId, payload}, {retryLimit: 3, retryBackoff: true, ...dedupe})` — see the dedupe rule below |
| `main_service/lib/notifyZorgoEvent.ts` | body becomes `await emitAgentEvent(...)`. Keep the name and signature so the 8 call sites are untouched this phase. |
| `agent_service/src/engine/registry.ts` | `emitZorgoEvent` stays, but is now called by a queue consumer rather than the HTTP route |
| `agent_service/src/engine/triggerWorker.ts` | register a worker on `AGENT_EVENTS` that runs `getSkillsByEvent(eventName)` and calls **`runAgentTriggerJob`** (`:153`) per skill — `handleTriggerJob` (`:61`) is module-private and stays that way |

**Routing stays on the consumer side.** main_service enqueues a single job; agent_service resolves
which skills care. The registry stays next to the skills, and main_service never imports them.

### The dedupe rule (do not use a `franchiseId` fallback)

`singletonSeconds` in pg-boss v12 is a **debounce window**
(`manager.getDebounceStartAfter`), not idempotency: the second send with the same key inside the
window is dropped on the floor. So the key must identify *the thing that must not happen twice*, and
an event with no such identity must not get a key at all.

```ts
// ponytail: order_id is the only dedupe identity we have. No key ⇒ no debounce ⇒ at-least-once.
const dedupe = typeof payload.order_id === "number"
  ? { singletonKey: `${eventName}:${payload.order_id}`, singletonSeconds: 3600 }
  : {};
```

`${eventName}:${payload.order_id ?? franchiseId}` — the earlier draft — is actively destructive.
`inventory.stock_changed` carries only `location_id` and fires on **every** order deduction
(`deduction.ts:64`); under a franchise-keyed 1h debounce a busy franchise would emit one inventory
event per hour and drop the rest. Same for `inventory.*_added` and `agent.test`.

Even keyed on `order_id`, a 1h window means a `catering.confirmed` → `charge_failed` → re-confirm
cycle inside the hour silently loses the second confirm. Accepted: that flow needs a human in it
anyway, and losing a duplicate confirm beats double-charging. Revisit if it shows up.

### What collapsing to one queue costs

Today each skill has its own `agent-${skillId}` queue (`triggerWorker.ts:130-150`), so a failing
skill retries alone. One `AGENT_EVENTS` job that fans out to N skills means **a retry re-runs every
skill for that event** — duplicate sends.

That is survivable only because `handleTriggerJob` already try/catches per franchise
(`triggerWorker.ts:121-126`) and never rethrows: the job completes even when a skill fails, so
`retryLimit` covers process death and nothing else. Keep it that way. If a skill ever needs a real
retry, it re-enqueues onto its own `agent-${skillId}` queue rather than failing the fan-out job.

**`getBoss()` is lazy** (`boss.ts:20`), so services that never emit an actionable event never open a
pg-boss connection. Confirm gateway has `DATABASE_URL` before assuming otherwise.

**Verify** — `packages/zorgo/backend/messaging/emitAgentEvent.test.ts`, fake `boss` capturing
`send()` args:
- an event with `order_id` produces `singletonKey: "<name>:<id>"` + `singletonSeconds: 3600`
- an event **without** `order_id` produces **no** `singletonKey` and no `singletonSeconds` — this is
  the `inventory.stock_changed` regression guard; assert it by name
- `retryLimit`/`retryBackoff` are on every send
- the queue name is `AGENT_EVENTS` and the payload round-trips `{eventName, franchiseId, locationId, payload}`

Then manually, once: emit `agent.test` from main_service, assert the `agentTest` skill fires. Kill
agent_service, emit again, restart — the job must still run. That second half is the entire point of
the phase and no unit test covers it.

**Do not delete yet:** `/internal/zorgo-events` and its env vars. Phase 5.

---

## Phase 2 — One vocabulary

> **DONE in code** — worklog, deviations and the un-run runtime gate are in
> `docs/handoffs/handoff-staff-sms-notifications.md` Part 6. Three things below were *not* built as
> written: `cateringCharge.ts` does not emit `confirmed` (its callers do, and they know `via`),
> there is no `agent.test` descriptor, and 2a took the uniform-required option.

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

**"Loudly" is a lie today and this is the trap in the whole phase.** `safeParse` failure
`console.error`s and `return`s — no throw. **The log row is silently dropped.** So widening
`orderShapes` breaks every existing emitter that doesn't yet pass `franchiseId`/`locationId`, and
breaks it invisibly. These are *not* in the 2d migration table and must be done in the same commit:

| Site | Descriptor | Currently passes |
|---|---|---|
| `universal/store/OrderStore.ts:467` | `order.placed` | `{orderId, total, itemCount}` |
| `universal/store/OrderStore.ts:396` | `order.completed` | `{orderId}` |
| `webhook.ts:114` | `order.paid` | `{orderId, paymentMethod}` |
| `main_service/lib/utils.ts:1021` | `order.paid` | `{orderId, paymentMethod}` |
| `orders.ts:428` | `order.canceled` | `{orderId, reason}` |

`OrderStore` is a client store — it has `location_id` in scope but must source `franchiseId`
(BrandingStore / the active location). If that turns out to be awkward, the alternative is
`franchiseId`/`locationId` required **only** on the descriptors in `ACTIONABLE_EVENTS` and optional
on the rest. Decide before writing 2a; do not split `orderShapes` in two to dodge it.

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

`emit` is **synchronous** — it returns `void` and fire-and-forgets the insert (`void client.from(...)`).
"Enqueue first" therefore means one of two things, and the plan picks the first:

1. **`void emitAgentEvent(...).catch(...)` before the insert.** No ordering guarantee, no signature
   change, no call-site churn. `emitAgentEvent` awaits `getBoss()` internally.
2. Make `emit` async. Touches the contract of every logger call site. Not worth it.

### 2c-bis. The client ingest path does not go through `emit`

`POST /events` (`main_service/src/routes/events.ts:48`) validates `payload` as an opaque
`z.record(...)` and pushes onto a **BullMQ** `"events"` queue — an entirely separate writer from
`createBackendLog`. Arming `emit` therefore arms **backend emits only**.

That matters concretely: `OrderStore.createPosOrder` emits `order.placed` client-side
(`OrderStore.ts:467`), so **a POS order would never fire `orderNotifications`**. Two options:

- **Scope it (default).** `order.placed` for notification purposes means the backend one at
  `create-order.ts:92`. State that; POS orders reach `orderNotifications` via `order.completed`
  from `webhook.ts` instead.
- Put the same `ACTIONABLE_EVENTS` check in the BullMQ events worker. Only if the first is wrong.

Either way this is a decision, not an oversight — write down which one.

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
registry at `registry.ts:16`) and `cateringBrief`.

All three catering emits already pass `location_id` (`utils.ts:238`, `cateringCharge.ts:72`/`:111`),
so Phase 3's location keying works the moment the schema requires it.

**No data migration.** `catering_order.*` names never reach the `events` table — they only travel
the HTTP bridge into pg-boss. `order.placed` keeps its name, so `conversionMetrics.ts:102`,
`customerMetrics.ts:121`, `webhook.ts:102` and `utils.ts:1009` are untouched.

Also update `packages/zorgo/universal/components/OrderTable/OrderPreviewModal.tsx:30`, which maps
event names to display labels, with the new `order.catering.*` entries.

**Verify** — `packages/zorgo/universal/log/events/events.test.ts`:
- `order.catering.requested.name === "order.catering.requested"`
- every `orderShapes` key appears under both `order` and `order.catering`
- every member of `ACTIONABLE_EVENTS` resolves to a real descriptor (no orphan strings)
- **one case per emitter in the 2a table**: build the exact payload that call site builds and assert
  `descriptor.schema.safeParse(payload).success`. This is the only thing standing between you and a
  silent dropped log row, so it is the most important test in the phase.
- a non-actionable descriptor (`website.page_viewed`) is **not** in `ACTIONABLE_EVENTS`

**Not in `define.ts`**: `events/order.ts` imports `build` from it, so reaching back the other way
closes an import cycle. `define.ts` keeps its own structural self-check unchanged.

Plus `packages/zorgo/backend/log/emit.test.ts` with a fake supabase + fake `emitAgentEvent`:
an actionable descriptor enqueues **and** inserts; a non-actionable one inserts only; an invalid
payload does neither.

---

## Phase 3 — Recipient resolution (pure addition, zero risk)

> **DONE** — worklog and deviations in `docs/handoffs/handoff-staff-sms-notifications.md` Part 7. Two things
> below were not built as written: the grant intersection reads the `permissions` row directly rather than
> calling `authorize()` (which ORs franchise against location), and both transports return `{sent, errors}`
> instead of throwing, so Phase 4's `buildAlert` has the failure text.

> **Nothing writes the prefs yet.** `userSettingsSchema.ts:8` defines `catering_notify.{email,sms}`
> and the migration adds the consent columns, but handoff 4e (the dashboard UI) is not started and
> no code reads or writes `user_settings`. So `subscribersForLocation` returns **only the legacy
> `franchise_feature_config` emails** until 4e ships. That is fine — it is exactly today's behavior,
> routed through one function instead of two copies — but do not report Phase 3 as "staff can now
> subscribe."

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

**This overturns a decision already recorded in that file**, so it must *replace* the second bullet
under "Known gaps", not sit next to it. That bullet currently says the `resend` /
`@react-email/render` deps were left in agent_service "for reintroduction as a proper channel later,
not re-added ad hoc per feature." The answer this plan gives is: email never becomes an
`AgentAlertChannel`; it becomes the transport half of `notifications/`, and `alerts/` keeps its five
dashboard-audience channels. Rewrite the bullet to say that, with the reasoning below.

`AgentAlertChannel` stays `tech|pos|both|dev_portal|slack`. **Email and SMS are not added to it** —
it is a DB column on `agent_alerts.channel` meaning *which dashboard audience sees this row*, and a
text message is not an audience.

**Verify** — `packages/zorgo/backend/notifications/recipients.test.ts`, fixtures only, no live
Supabase (follow `userSettingsUtils.test.ts`'s hand-rolled client):
- pref for locations `[1,2]` + grant for `[2]` yields only `2` — the grant narrows the wish
- pref for `[3]` + **no** grant for `3` yields nothing (a revoked grant must not leak)
- `sms_consent_status: "unsubscribed"` drops the sms channel but keeps email; `"none"` likewise
- `"subscribed"` but no `auth.users.phone` yields no sms channel
- a legacy `franchise_feature_config` email with no `user_id` survives with `channels: ["email"]`
  and no consent check
- a legacy email that matches a subscriber's address dedupes to one recipient
- `location_id: null` legacy entries match every location; a mismatched `location_id` is excluded

---

## Phase 4 — The skills (highest blast radius)

> **DONE in code** — worklog and deviations in `docs/handoffs/handoff-staff-sms-notifications.md` Part 8.
> Three things below were not built as written: `cateringBrief` stayed cron-only (4c's split resolved in
> favour of `orderNotifications` owning every per-order send), the customer receipt hangs off
> `order.completed` rather than `order.placed` (no charge exists at placed-time), and the end-to-end run is
> **blocked** on the `DATABASE_URL`/`SUPABASE_URL` split.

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
`generateCateringOrderPdf` stay in `@zorgo/backend` and are imported — agent_service declares
`resend`, `@react-email/render` and `@react-pdf/renderer` **directly** in its own `package.json`, so
**no new dependency**. (Do not assume this holds elsewhere: `@react-pdf/renderer` is a
*devDependency* of `packages/zorgo`, and `background_workers` does not have it at all. Anything
needing the PDF has to declare it.)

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

**Verify** — `agent_service/src/skills/orderNotifications/trigger.test.ts` (that service's own
config, `include: ["src/**/*.test.ts"]`), with fake transports capturing sends:
- each of the four `invokedBy.eventName` branches sends exactly the set it owns and nothing else
- `order.catering.requested` sends staff email + staff SMS and **no** customer email
- zero recipients → no send, and `buildAlert` returns an `AlertPage` (not `null`)
- a rejecting transport → `buildAlert` returns an `AlertPage` naming the failure
- a successful send → `buildAlert` returns `null`
- an SMS recipient without consent is absent from the SMS set but present in the email set

Plus `alwaysOn`: a skill with `alwaysOn: true` runs on an empty config without touching
`agent_skill_config`; one without it keeps today's lookup. Assert with a fake supabase that records
whether the table was queried at all.

Then end to end on the branch project — one requested order produces exactly one staff email, one
SMS per opted-in manager, and one customer email. Re-deliver the same Stripe webhook and assert
nothing sends twice. **And grep the logs for `[log] invalid payload`** before calling it done.

---

## Phase 5 — Cleanup

> **DONE** — worklog in `docs/handoffs/handoff-staff-sms-notifications.md` Part 9. Four things below
> were not written down here and had to be handled: `emitZorgoEvent` in `registry.ts` lost its only
> caller with the route and went too, `backendCateringUtils.ts` turned out to be *entirely* the two
> send functions so the whole file went, `scripts/emit-agent-test.mjs` imported the deleted
> `notifyZorgoEvent` and was repointed at `emitAgentEvent`, and the bruno request +
> `docs/zorgo_backend/zorgo_agent/agent.md` still documented the deleted HTTP route.

- Delete `notifyZorgoEvent.ts`, `agent_service/src/routes/internal.ts`'s `/zorgo-events` handler,
  and `zorgoEvents.ts`.
- **Both env vars stay.** Already checked, do not re-derive:
  - `AGENT_SERVICE_URL` — `gateway/src/middleware/forward.ts:7` proxies every agent_service request
    through it, and `main_service/src/health.ts:56` reports it.
  - `ZORGO_INTERNAL_SERVICE_SECRET` — `agent_service/src/health.ts:32` checks it, and
    `internal.ts:7-19` is a router-level guard, so deleting only the `/zorgo-events` handler leaves
    the guard covering whatever else lands on that router later.
- Delete `backendCateringUtils.ts`'s send functions and the `console.log` debug block at
  `backendCateringUtils.ts:42-55`.
- Keep `TWILIO_ACCOUNT_SID` / `TWILIO_MESSAGING_SERVICE_SID` in **both**
  `background_workers/src/health.ts:35-36` and `main_service/src/health.ts:43-44` — handoff 4b left
  them flagged for removal *"unless 4d ends up sending staff alerts from a worker."* It does now.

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
- **A retry of the fan-out job re-runs every skill for that event.** The cost of one `AGENT_EVENTS`
  queue instead of per-skill queues. Bounded today only because `handleTriggerJob` swallows skill
  errors and never fails the job — so retries fire on process death alone. See Phase 1.
- **Events without an `order_id` are at-least-once, not exactly-once.** No dedupe identity ⇒ no
  `singletonKey`. A Stripe retry of a non-order event double-fires. Nothing actionable is in that
  set today, and the alternative (a franchise-keyed debounce) drops real events.
- **No throttle.** A location with 40 orders in an hour texts its managers 40 times. Twilio long
  codes are ~1 msg/sec; batched email is one Resend call per event regardless of recipient count.
  Revisit only if it actually bites.
- **Batched email exposes the recipient list.** One Resend call with `to: [...]` means every staff
  recipient sees the others' addresses — same as `backendCateringUtils.ts:63` does today. Same
  franchise, so accepted. Switch to per-recipient sends if `notifications/` ever crosses a franchise
  boundary.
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

Grouped by blast radius, not ticket count. **Every checkpoint requires `pnpm test` green from the
repo root (plus `pnpm test` in `agent_service` from Phase 4 on), with the summary pasted.** A phase
without its test file is not at its checkpoint.

1. **After Phase 1** — transport swapped, zero behavior change. Verifiable in isolation.
2. **After Phase 2** — vocabulary merged, all call sites moved. Nothing new sends yet.
   Gate this one on a grep proving **zero** `[log] invalid payload` lines across a full POS →
   pay → complete → catering-request run. A silent `safeParse` drop is the failure mode of the
   whole phase and it will not announce itself.
3. **After Phase 4** — first real change to customer-facing email. The one that needs eyes.

Phase 3 folds into checkpoint 2 (pure addition), Phase 5 into checkpoint 3.
