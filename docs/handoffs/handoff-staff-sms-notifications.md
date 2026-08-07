# Handoff — Staff catering notifications & SMS consent (branch `catering-v2`)

**Repo:** `/home/casey/Documents/GitHub/Zorgo` · **Git branch:** `catering-v2` · **Date:** 2026-08-06

**Supabase branch `catering-authorization-changes` = project ref `vbckgqsphaytqchptzmb`. Production is `dhnpoxorllfdobwftkyb` — do not query or migrate prod for this work.** The CLI's `supabase/.temp/project-ref` currently points at **prod**, so any `supabase config push` or `db push` run today hits production. Relink before using the CLI.

## The job

Let staff manage their own notification preferences — which locations they get catering-order alerts for, on email and SMS — with the SMS half tied to a real, revocable consent record.

**Migrations:** every migration on this git branch is applied to the branched Supabase project automatically when a commit is pushed. Production stays manual, via the Supabase website. Never auto-apply to prod.

---

## Part 1 — Written, not yet applied or wired

Seven files. Typechecks clean in `main_service`; 5/5 tests pass via `npx vitest run packages/zorgo/universal/utils/userSettingsUtils.test.ts` **from the repo root** (the only `vitest.config.ts` is at the root — running from inside `packages/zorgo` fails on a missing setup file).

| File | State |
|---|---|
| `supabase/migrations/20260806040000_user_settings_prefs_and_sms_consent.sql` | applies to the branch project on push |
| `packages/zorgo/universal/schemas/userSettingsSchema.ts` | new |
| `packages/zorgo/universal/utils/userSettingsUtils.ts` | new |
| `packages/zorgo/universal/utils/userSettingsUtils.test.ts` | new |
| `packages/zorgo/universal/schemas.ts` | +1 export line |
| `packages/zorgo/universal/utils/index.ts` | +1 export line |
| `apps/zorgo_backend/services/main_service/src/routes/twilio-opt-out.ts` | staff STOP path added |

Pre-existing and unrelated: `npx tsc --noEmit` in `packages/zorgo` reports `universal/store/logDiagnostics.ts(1,44): TS2307: Cannot find module '../diagnosticSchemas'`. Confirmed present with these changes stashed. Do not try to fix it as part of this work.

### Design decisions worth not relitigating

- **Preferences do not live on the `permissions` table.** RLS is row-level, so it cannot stop a franchise owner's existing `FOR ALL` policy from writing another user's prefs; `applyGrant` in `routes/invites.ts` deletes and re-inserts the permissions row on re-invite, destroying anything stored there; and cardinality is per-(user, franchise), not per-user.
- **`user_settings` already existed but was unusable** — RLS on with zero policies, no unique on `user_id` (so `.upsert({ onConflict: "user_id" })` had nothing to conflict on), no FK, NOT NULL timestamps with no defaults. The migration repairs all of that rather than creating a new table.
- **No phone column, anywhere in `public`.** `auth.users.phone` is written only by the OTP flow, which is what makes it unforgeable. A mirror in `user_settings` would be self-writable under the new `user_settings_self` policy. Read the phone from `auth.users`.
- **Consent is real columns, not inside the `settings` jsonb.** The STOP webhook must revoke without a read-modify-write race against a user editing prefs in the browser. Column names mirror `public.marketing_consent` so staff and customer consent share one vocabulary.
- **`setSmsConsent` is the only writer for those columns.** On unsubscribe it deliberately omits `sms_consent_at` from the payload — not writing it is what preserves the audit trail without a read. There is a test pinning this; don't "fix" it into an explicit preserve.
- **Preferences are a wish, not a grant.** `catering_notify.{email,sms}` holds location_ids the user *wants*. The send path must intersect them with the user's live `permissions` row, because a grant can be narrowed after the pref was written.
- `get_user_ids_by_phone` is granted to `service_role` only, unlike its `get_user_id_by_email` sibling — an inbound number is attacker-controlled, and exposing this to `anon`/`authenticated` would be a user-enumeration oracle. It returns *all* matches because two accounts can share a number and STOP must silence every one.

---

## Part 2 — Supabase Auth (DONE, verified working on the branch)

Phone OTP is live on `vbckgqsphaytqchptzmb` and a real code was received. Settings that matter:

- SMS Provider = **Twilio Verify** (not "Twilio"). The Verify Service SID (`VA…`) goes in the `message_service_sid` field.
- **Enable phone confirmations = ON.**

Three failure modes were hit getting there; an agent re-treading this should recognize them:

| Symptom | Cause |
|---|---|
| `403 invalid JWT: unable to parse or verify signature` | Wrong key for the endpoint, or a JWT whose `ref` claim is prod rather than the branch. **Corrected 2026-08-07:** the blanket claim that admin endpoints need legacy `eyJ…` keys is wrong — `GET /auth/v1/admin/users` on `vbckgqsphaytqchptzmb` returns 200 with the `sb_secret_…` key, verified by curl. This matters because `recipients.ts:29` calls `auth.admin.getUserById` to read the phone; it works on the modern key. |
| `PUT /user` returns 200, phone applied, **no SMS sent, no Twilio log entry** | `sms_autoconfirm` was on / phone confirmations off. |
| `sms_send_failed: Invalid From Number (caller ID): VA0b2e…` | Provider dropdown was "Twilio" instead of "Twilio Verify", so the Verify SID was passed as a From number. |

**Phone confirmations being ON is a security invariant, not a preference.** The entire no-phone-column design rests on `auth.users.phone` being unforgeable. With autoconfirm on, any authenticated user can `PUT /user` with a coworker's number and start receiving their alerts. If you ever see that setting off, stop and fix it before anything else.

**Keep OTP on Verify.** [Twilio exempts Verify from A2P 10DLC Brand and Campaign registration](https://www.twilio.com/docs/messaging/compliance/a2p-10dlc/quickstart), so auth traffic stays off the campaign in Part 3 and an A2P rejection can't lock people out of verifying their numbers.

### `supabase/config.toml` — does not exist yet

All auth config above is dashboard-only and **does not propagate between branch and prod**. There is no `supabase config pull` — `supabase config` has exactly one subcommand, `push`, which asserts local config over the linked remote. Running `supabase init` and pushing the generated defaults would silently reset prod's auth settings.

To create it safely: `supabase init` → **relink to the branch first** (`supabase link --project-ref vbckgqsphaytqchptzmb`, whose diff output doubles as the reconciliation report) → reconcile → push to branch → only then prod. Read live remote values via `GET https://api.supabase.com/v1/projects/{ref}/config/auth` with a `SUPABASE_ACCESS_TOKEN` bearer, filtering the response — it carries SMTP and OAuth secrets.

The auth block, once written:

```toml
[auth.sms]
enable_signup = false        # phone must not become a second account-creation path
enable_confirmations = true  # the security invariant above

[auth.sms.twilio_verify]     # NOT [auth.sms.twilio]
enabled = true
account_sid = "AC…"
message_service_sid = "VA…"  # Verify service SID
auth_token = env(SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN)
```

Installed CLI is 2.24.3 against 2.111.0 current; `[remotes.<name>]` and most of config-as-code postdate it. Upgrade before relying on those.

---

## Part 3 — Twilio setup for staff alerts (A2P SUBMITTED, IN REVIEW)

**Status: the A2P 10DLC Brand + Campaign registration has been submitted and is under review by Twilio.** Steps 1–3 below are done; 4 and 5 are blocked until it clears.

**Franchise subaccounts are out of scope and are not a compliance gap.** Messages sent on a franchise's behalf are authorized under a separate service registered for marketing, which the customer explicitly consents into. That path keeps sending with a bare `from` number and is unaffected by everything below.

**Decision: send staff alerts from one Zorgo-owned number on the master account, not from per-franchise subaccounts.** The consent record is one row per user, global. Per-franchise senders would contradict it — an employee at three franchises would get texts from three unknown numbers — and each subaccount's A2P campaign is registered under a use case that operational staff alerts may not match. One Zorgo sender means one registration.

1. **Get off Twilio trial.** Trial accounts can only send to verified caller IDs and cannot register A2P.
2. **Buy a 10DLC number on the master account** — not inside a franchise subaccount.
3. **Register A2P 10DLC. Start this first; it is the long pole (days, not minutes).** Brand = Zorgo (EIN, address, contact). Campaign use case = **Low Volume Mixed**. Sample messages must be the actual catering alert text, and the opt-in description must describe the real mechanism: staff toggle it on in dashboard settings after verifying their number by OTP. A description that doesn't match reality is what gets rejected.
4. **Create a Messaging Service**, add the number to its sender pool, attach the campaign. Send with `messagingServiceSid`, not `from`.
5. **Advanced Opt-Out on**, and set the service's inbound webhook to `POST https://<main_service>/twilio/opt-out`. **Without this the staff STOP handler already merged in Part 1 is dead code and the system is non-compliant while appearing to work.**

---

## Part 4 — Code tasks (4a, 4b, 4c DONE — uncommitted on `catering-v2`)

Diff at time of writing: 7 files, +95/−52, plus two new test files. `npx tsc --noEmit` clean in `main_service`; 22/22 tests pass in `main_service` and 5/5 in `packages/zorgo/backend/messaging` — **run vitest from the repo root**, the only `vitest.config.ts` lives there.

### 4a. Extract the send core from `sendFranchiseSms` — DONE

`packages/zorgo/backend/messaging/sms.ts` now exposes `sendSms({ accountSid, to, body, messagingServiceSid?, from?, force? })` as the core, with `sendFranchiseSms({ franchiseId, to, body, force? })` reduced to a resolve-then-call. Cost check and `SendSmsResult` shape are unchanged and live in the core. Both are re-exported from `messaging/index.ts` alongside the new `SendFranchiseSmsOptions` type.

Two deviations from the original sketch, both deliberate:

- **`accountSid` is required, not an optional `subaccountSid?`.** API-key auth puts the account SID in the request path, and the Twilio SDK silently falls back to the `SK…` key SID when it is omitted, which 404s. Making it an explicit param removes the hidden default and the branch. Consequence: the staff path needs the **master account SID**, which did not exist as an env var — see 4b.
- **No "exactly one of `from`/`messagingServiceSid`" guard.** Twilio returns a clear error when both are missing and the existing catch surfaces it. `messagingServiceSid` wins if both are passed.

`getTwilioClientForSubaccount` became `getTwilioClient(accountSid)`. The identical copy in `main_service/lib/clients.ts` turned out to have **zero importers** — it was dead code, not duplication to consolidate. Deleted, along with a stale block comment documenting a `curl` against a `/send-sms` route that does not exist. That file is now 40 → 12 lines and holds only `supabase` (38 importers), `redis` (4), `resend` (4).

**Franchise blasts are byte-identical to before**, verified by test rather than inspection: `sendFranchiseSms` still produces `twilio(SK, secret, { accountSid: <subaccount> })` and `create({ body, to, from: <number> })`, asserted with `toEqual` so a stray `messagingServiceSid` would fail. The only production call site is the blast worker at `background_workers/src/workers/smsExecutorWorker.ts:216`, which passes no `force`.

One cosmetic behavior change: the cost check now runs *after* the franchise config lookup, so a franchise with no Twilio config sending an over-limit body returns `No Twilio config found` where it previously returned `COST_SAFETY`. Both land as `status: "failed"` in the worker; only the `errorMessage` string differs.

### 4b. Env + healthcheck — DONE

**Three** new env vars, not the one originally predicted. None of them existed in the repo; there is no `.env.example` anywhere, so these healthcheck calls are the only written record of what Twilio needs.

| Var | Why | Declared in |
|---|---|---|
| `TWILIO_ACCOUNT_SID` | master account SID for the request path (see 4a) | both services |
| `TWILIO_MESSAGING_SERVICE_SID` | the Zorgo staff sender | both services |
| `TWILIO_AUTH_TOKEN` | signature validation (see 4c) | `main_service` only |

Dropped the `ZORGO_` infix the original note used — the whole env is Zorgo's, and franchise senders come from `franchise_info`, so there is nothing to disambiguate against.

All added to the existing non-critical `twilio_keys` check, matching `stripe_key`/`resend_key`. Practical effect: **both services report `degraded` (HTTP 200, not 503) until the vars are set**, which will be the case until A2P clears and the Messaging Service exists. That is the check working, not a regression.

**Open, deliberately left as-is:** `TWILIO_ACCOUNT_SID` and `TWILIO_MESSAGING_SERVICE_SID` are declared in `background_workers/src/health.ts` too, but that service only sends franchise blasts and reads neither. It will show `degraded` for vars it never uses. Drop them from that file unless 4d ends up sending staff alerts from a worker.

### 4c. Secure `/twilio/opt-out` — DONE

Real `twilio.validateRequest` in `main_service/src/routes/twilio-opt-out.ts`, inline at the top of the handler after the single `parseBody()` (a middleware would have had to parse the body a second time). Returns 403 on any failure and **fails closed when `TWILIO_AUTH_TOKEN` is unset**.

**Deploying this without setting `TWILIO_AUTH_TOKEN` breaks the existing customer opt-out path** — every webhook 403s. Correct failure direction, but it is a live behavior change, not a dormant one. Set the var before this merges.

**The fragile part is URL reconstruction, not the crypto.** Twilio signs the exact public URL it posted to; TLS terminates at Railway's edge, so the request reaches the process as `http` on an internal host and a naive `c.req.url` would fail every signature. `signedUrl()` rebuilds from `x-forwarded-proto` / `x-forwarded-host`, falling back to `host`. If signatures fail in staging, look there first — the failure log includes the computed URL, so compare it against the webhook URL in the Twilio console. Comma-separated `x-forwarded-host` (multi-proxy) is not handled.

`twilio-opt-out.test.ts` pins five cases: valid signature succeeds and unsubscribes staff; missing signature, wrong-token signature, and a valid signature replayed against a different URL all 403 without touching consent; unset token 403s. The test mounts the route under a parent Hono at `/twilio/opt-out` exactly as `server.ts` does — **the mount path is part of the signed URL**, and mounting at `/` makes the valid-signature case fail. It uses `vi.hoisted` + static imports because `main_service`'s tsconfig rejects top-level `await`.

### 4d. Send-side fan-out (explicitly deferred, not designed)

Nothing reads `user_settings` yet. Current recipients come only from `franchise_feature_config.catering.notification_emails`, at `packages/zorgo/backend/backendCateringUtils.ts:30` and `apps/zorgo_backend/services/agent_service/src/skills/cateringBrief/trigger.ts:47`. Unioning subscribers in is where the grant-intersection rule above gets enforced. **The user has not approved a design for this — do not start it without asking.**

### 4e. Dashboard UI (not started)

The settings surface at `apps/zorgo_site/app/(dashboard)/users/`. Display name lives in `auth.users.user_metadata`, written with `supabase.auth.updateUser({ data: { full_name } })` — deliberately **not** in `user_settings`, and never anywhere authorization is read from, since `user_metadata` is user-writable. Three sites already read it; nothing writes it yet.

### 4f. Loose thread (NOT STARTED)

`notifications.manage_self` is declared at `packages/zorgo/universal/capabilities.ts:60` and granted to staff/manager/owner/rep (lines 83, 106) but **enforced nowhere**. Decide whether the preferences endpoint checks it or whether the capability should be deleted.

---

## Part 5: Worklog. Update after every batch of changes — Event-driven notifications, Phase 1 (DONE, verified end to end — uncommitted on `catering-v2`)

Plan: `docs/notifications/plan-event-driven-notifications.md`. Phase 1 only — durable transport, no call sites change. **Phases 2–5 are unstarted.**

The HTTP hop from `main_service` → `agent_service /internal/zorgo-events` was fire-and-forget, so every event emitted while `agent_service` was down was lost. It is now a pg-boss job on the shared `DATABASE_URL`.

| File | State |
|---|---|
| `packages/zorgo/backend/messaging/emitAgentEvent.ts` | new — `emitAgentEvent(job)` + `AgentEventJob` |
| `packages/zorgo/backend/messaging/emitAgentEvent.test.ts` | new — 4 tests |
| `packages/zorgo/backend/messaging/messagingQueues.ts` | +1 line: `AGENT_EVENTS: "agent-events"` |
| `packages/zorgo/backend/messaging/index.ts` | +1 export line |
| `apps/zorgo_backend/services/main_service/lib/notifyZorgoEvent.ts` | body swapped to `emitAgentEvent`; name and signature unchanged |
| `apps/zorgo_backend/services/main_service/lib/logger.ts` | new — the pino instance, moved out of `src/server.ts` |
| `apps/zorgo_backend/services/main_service/src/server.ts` | now `import { log } from "../lib/logger"; export { log };` |
| `apps/zorgo_backend/services/agent_service/src/engine/triggerWorker.ts` | fan-out consumer on `AGENT_EVENTS` |
| `apps/zorgo_backend/services/main_service/scripts/emit-agent-test.mjs` + `package.json` | new — `pnpm emit:agent-test <franchiseId>` |

`npx tsc --noEmit` clean in `main_service`. `pnpm test` from the repo root: **182/184**, the 2 failures being `marketingConsent.test.ts` and `targeting.test.ts`, both pre-existing — proven by a `git stash -u` baseline of `2 failed | 178 passed (180)`, not by inspection. Don't chase them as part of this work.

### Decisions worth not relitigating

- **All 8 `notifyZorgoEvent` call sites are untouched.** The function kept its name, signature, `void` return, and never-throws contract; only the body changed. That was the point of Phase 1 — `webhook.ts:117`, `inventory.ts:165/406/415`, `create-order.ts:99`, `deduction.ts:64`, `cateringCharge.ts:68/107`, `utils.ts:233` are all unmodified.
- **Routing lives on the consumer.** `main_service` enqueues one job per event and knows nothing about skills; `agent_service` resolves subscribers via `getSkillsByEvent`. The registry stays next to the skills, and adding a skill needs no `main_service` deploy.
- **`singletonKey` is a debounce window, not idempotency.** A second send inside `singletonSeconds` is dropped on the floor. So the key is applied *only* when `payload.order_id` is a number (`eventName:order_id`, 1h) — `inventory.stock_changed` fires repeatedly for the same franchise with no order identity, and any coarser key would silently eat real events. There is a test named for exactly this; don't "improve" it by adding a fallback key.
- **The enqueue is not atomic with the Supabase write above it.** `boss.send()` runs on its own connection, so a crash between the two loses the event. Accepted, marked with a `ponytail:` comment. A real transactional outbox is the upgrade path if it ever bites.
- **The consumer calls the module-private `handleTriggerJob`, not `runAgentTriggerJob`** as the plan sketched — the latter is a thin wrapper kept for demos. `handleTriggerJob` swallows per-skill errors, so a pg-boss retry of an `AGENT_EVENTS` job only ever happens on process death, which is the intent.
- **`emitZorgoEvent` and `/internal/zorgo-events` are still live.** Phase 5 deletes them. Nothing was ripped out early.
- **The pino instance moved to `lib/logger.ts` rather than `lib/` importing `../src/server`.** `server.ts` ends in `serve(...)`, so that import would boot an HTTP listener from any CLI entry reaching `notifyZorgoEvent` — concretely, it would have broken `emit:agent-test`. `server.ts` re-exports `log`, so the ~20 `import { log } from "../server"` call sites still resolve.

### Verifying it locally

```bash
export DATABASE_URL=$(grep '^DATABASE_URL=' .env | cut -d= -f2- | tr -d '"')   # from main_service/
pnpm emit:agent-test 11
```

**`agent_service` must be restarted** for the new `AGENT_EVENTS` worker to register.

Use **franchise 11**. Franchise 1 has an `agent_skill_config` row for `agent-test` with `enabled = false` and is deliberately left that way as a live negative control — it logs `No enabled config for "agent-test" (franchise=1); skipping.`, which is the config gate working, not a transport failure.

Test 1 (happy path, franchise 11) is confirmed working. **Test 2 — the durability half — has not been run:** kill `agent_service`, emit, confirm the `pgboss.job` row sits at `state = 'created'`, restart, and watch `[AGENT_TEST]` fire on boot. That is the whole reason for Phase 1; run it before trusting it.

### Blocker for Phase 4

`main_service`'s `DATABASE_URL` points at **`dhnpoxorllfdobwftkyb`** while its `SUPABASE_URL` points at **`vbckgqsphaytqchptzmb`**. `agent_service` has both on `dhnpo…`. The shared `DATABASE_URL` is the only reason the pg-boss transport works at all — but `main_service` writes business data over PostgREST to a *different* project than `agent_service` reads from.

Harmless for `agent.test`, which carries no data. **It will break Phase 4's `orderNotifications`**, which re-fetches the order by id from the payload. Decide which project is canonical before starting Phase 4.

---

## Part 6: Worklog — Event-driven notifications, Phase 2 (DONE in code; the runtime gate has NOT been run)

Plan: `docs/notifications/plan-event-driven-notifications.md`, Phase 2. **Phases 3–5 unstarted.** The Phase 4 blocker above is still open and untouched.

Two event vocabularies became one. `zorgoEvents.ts`'s `ZorgoEventNameSchema` is no longer referenced by any emitter, and `emit()` in the backend logger now writes the `events` row *and* enqueues the `AGENT_EVENTS` job. All 8 `notifyZorgoEvent` call sites are gone.

| File | State |
|---|---|
| `packages/zorgo/universal/log/events/order.ts` | rewritten — `orderShapes` spread into both `order` and a nested `order.catering` subtree; `franchiseId`+`locationId` required on every shared action |
| `packages/zorgo/universal/log/events/inventory.ts` | new — the 3 inventory descriptors, migrated out of `zorgoEvents.ts` |
| `packages/zorgo/universal/log/events/index.ts` | + `ACTIONABLE_EVENTS` (8 members, descriptors not strings) |
| `packages/zorgo/universal/log/events/events.test.ts` | new — 22 tests |
| `packages/zorgo/backend/log/index.ts` | `emit()` enqueues via `emitAgentEvent` when `ACTIONABLE_EVENTS.has(d.name)`, before the insert |
| `packages/zorgo/backend/log/emit.test.ts` | new — 4 tests |
| `packages/zorgo/backend/messaging/emitAgentEvent.ts` + `.test.ts` | dedupe key `payload.order_id` → `payload.orderId` |
| `main_service`: `create-order.ts`, `webhook.ts`, `lib/utils.ts`, `lib/cateringCharge.ts`, `routes/orders.ts`, `routes/catering.ts`, `routes/inventory.ts`, `inventory/deduction.ts` | all 8 `notifyZorgoEvent` calls → `event.info(<descriptor>, …)` |
| `packages/zorgo/universal/store/OrderStore.ts` | `order.placed` / `order.completed` now carry `franchiseId`+`locationId`, sourced from `LocationStore` |
| `packages/zorgo/universal/components/OrderTable/OrderPreviewModal.tsx` | + 3 `order.catering.*` display labels |
| `agent_service` `ingredientUnitSetup` / `componentUnitSetup` / `inventoryAlert` triggers | `eventPayload` readers snake_case → camelCase |

`npx tsc --noEmit` clean in `main_service` and `agent_service`; `packages/zorgo` shows only the pre-existing `logDiagnostics.ts` TS2307. `pnpm test` from the repo root: **208 passed / 210**, the same 2 pre-existing `marketingConsent` / `targeting` failures, re-proven against a `git stash` baseline. `agent_service`'s own `pnpm test` still has no test files (Phase 4 adds them).

### Decisions worth not relitigating

- **`franchiseId`+`locationId` are required on *all* of `orderShapes`, not just the actionable ones.** The plan offered both; uniform won because it keeps one canonical shape per action and preserves zod inference (a `z.ZodRawShape` helper to apply scope selectively would have erased `z.input<D["schema"]>`). The cost was plumbing at 5 emitters, all of which already had the data or could reach it through the existing `franchiseOfLocation`. `order.failed`, `order.realtime_disconnected` and `order.confirmation_email_sent` are outside `orderShapes` and unchanged.
- **`order.placed` for notification purposes means the backend emit** (`create-order.ts`). Arming `emit()` arms backend emits only — the client path (`POST /events` → BullMQ) is a separate writer and was left alone. `OrderStore.createPosOrder` still writes its log row but never enqueues; POS orders reach the agent side via `order.completed` from `webhook.ts`. This was 2c-bis's default option, chosen deliberately.
- **`cateringCharge.ts` does *not* emit `order.catering.confirmed`**, though the plan's 2d table lists it. `orders.ts` and `catering.ts` both emit it immediately after `chargeCateringOrder` returns, so following the table literally would double-fire — and `via` (`pos`/`dashboard`/`email_link`) is only knowable at the callers. `charge_failed` stays in `cateringCharge`, which is the only place that sees it.
- **No `agent.test` descriptor, so it is absent from `ACTIONABLE_EVENTS`** despite the plan listing `agentTest.name`. Nothing emits it through the logger; `scripts/emit-agent-test.mjs` calls `notifyZorgoEvent` → `emitAgentEvent` directly and still works. A descriptor whose only purpose is membership in an allowlist it never consults is dead weight.
- **The dedupe key had to move to `orderId`.** Payloads are camelCase now; leaving `payload.order_id` would have silently disabled every `singletonKey` without failing a thing.
- **`notifyZorgoEvent.ts`, `zorgoEvents.ts` and `/internal/zorgo-events` are still live.** Phase 5 deletes them. `emit-agent-test.mjs` is now their only remaining caller — that is what keeps the Phase 1 durability check runnable.
- **`cateringCharge.ts` and `deduction.ts` build their own `createBackendLog("main_service")` at module scope** rather than importing `event` from `../server`. `server.ts` ends in `serve(...)` and imports the routes that import these modules, so either direction is a cycle or an accidental HTTP listener. Same reasoning as Phase 1's `lib/logger.ts` split.

### Behavior change worth watching

`webhook.ts` now writes an `order.completed` **row**; previously it only fired the agent event and no row existed. `conversionMetrics.ts` counts `DISTINCT anonymous_id` on that name `FROM events`, so the website funnel's completed stage will start reporting real numbers instead of near-zero. Read as a fix, but it is a dashboard number that will visibly jump.

### Not done — checkpoint 2's runtime gate

The plan gates this checkpoint on a grep proving **zero** `[log] invalid payload` lines across a full POS → pay → complete → catering-request run. **That has not been run.** A `safeParse` failure only `console.error`s and drops the row, so this is the failure mode of the entire phase and it will not announce itself.

The static stand-in is the 17-case table at the bottom of `events.test.ts` — one case per live emitter, building that call site's exact payload. It catches schema drift; it cannot catch an emitter nobody migrated. Run the real thing before Phase 4.

Nothing new sends yet, by design: `getSkillsByEvent("order.catering.requested")` returns `[]` today. Only `agentTest` and the three inventory skills declare `trigger.events`, and the inventory three are still commented out of the registry (`registry.ts:16-18`).

---

## Part 7: Worklog — Event-driven notifications, Phase 3 (DONE — pure addition, nothing calls it yet)

Plan: `docs/notifications/plan-event-driven-notifications.md`, Phase 3. **Phases 4–5 unstarted.** Phase 2's
runtime gate (the `[log] invalid payload` grep) and the Phase 4 `DATABASE_URL`/`SUPABASE_URL` split above are
both still open.

Recipient resolution now lives in one place. **Nothing imports it yet** — Phase 4's `orderNotifications` and
`cateringBrief` are what replace the two hand-rolled lookups at `backendCateringUtils.ts:30` and
`cateringBrief/trigger.ts:47`. Those two are untouched and still live.

| File | State |
|---|---|
| `packages/zorgo/backend/notifications/recipients.ts` | new — `subscribersForLocation(locationId, franchiseId, supabase)` + `Recipient` |
| `packages/zorgo/backend/notifications/transports.ts` | new — `sendNotificationEmail`, `sendNotificationSms`, `NotificationResult` |
| `packages/zorgo/backend/notifications/index.ts` | new — barrel |
| `packages/zorgo/backend/notifications/recipients.test.ts` | new — 12 tests |
| `packages/zorgo/backend/notifications/transports.test.ts` | new — 6 tests |
| `packages/zorgo/backend/index.ts` | +1 export block |
| `docs/notifications/CONTEXT.md` | `alerts/` vs `notifications/` boundary; the "email as a channel later" gap bullet rewritten; new gap bullet for the unwritten prefs |

`npx tsc --noEmit` in `packages/zorgo` shows only the pre-existing `logDiagnostics.ts` TS2307. `pnpm test` from
the repo root: **226 passed / 228**, the same 2 pre-existing `marketingConsent` / `targeting` failures.

### Decisions worth not relitigating

- **The grant comes from the `list_grants` RPC, not a fresh `permissions` query.** It already joins
  `permissions` to `auth.users` for the roster page, is `service_role`-only, and hands back the email in the
  same round trip — so recipient resolution is 2 queries (grants + `user_settings`), not 3. `UserGrant` in
  `capabilities.ts` already types the row.
- **Location coverage is read off the row, not through `authorize()`.** `authorize` ORs its tenant checks, so
  `{franchiseId, locationId}` passes on the franchise alone and a manager scoped to location 2 would be
  authorized for location 3. Correct for a page guard, wrong for a fan-out list. The predicate here is the
  strict one: `location_ids` empty/absent = franchise-wide, otherwise it must contain the location — the same
  reading `reducePermissions` gives it.
- **`notifications.manage_self` is still enforced nowhere** (4f). Deliberately not wired in here: a capability
  gate on the *send* path would silently drop alerts a user did opt into. It belongs on the write path, when
  4e builds the preferences endpoint.
- **The phone is fetched per SMS candidate via `auth.admin.getUserById`, and `phone_confirmed_at` is checked.**
  No migration, no new RPC, no `public` mirror. N is staff-per-location, so the serial round trips are not
  worth batching. An unconfirmed phone is treated as absent — belt and braces over the dashboard's
  "Enable phone confirmations" invariant in Part 2.
- **A legacy `franchise_feature_config` email that matches a subscriber merges into that one recipient rather
  than being skipped** — including re-adding the `email` channel to a subscriber who turned their own email
  pref *off*. The franchise's list is franchise config, not the user's pref, and dropping it would be a
  regression against today's behavior. There is a test for exactly this.
- **Transports take the `Resend` client as a parameter.** `packages/zorgo` does not depend on `resend`
  (agent_service and main_service do), so `backendCateringUtils`'s existing dependency-injection shape is
  followed rather than adding a dep to the shared package.
- **Both transports return `{sent, errors}` and never throw.** Phase 4's `buildAlert` needs the failure text to
  put in the `AlertPage`; a throw would only give it a stack. `sendNotificationSms` returns
  `errors: ["TWILIO_ACCOUNT_SID or TWILIO_MESSAGING_SERVICE_SID is unset"]` — which is the live state until
  A2P clears, and is why Phase 4 must ship the email half working and the SMS half visibly degraded.

### Reminder, not a defect

`subscribersForLocation` returns **only the legacy `franchise_feature_config` emails** on any real data today,
because 4e has not shipped and nothing writes `catering_notify`. That is today's behavior routed through one
function. It is not "staff can now subscribe."

---

## Part 8: Worklog — Event-driven notifications, Phase 4 (DONE in code; NOT verified end to end)

Plan: `docs/notifications/plan-event-driven-notifications.md`, Phase 4. **Phase 5 unstarted.** Phase 2's
runtime gate and the Phase 4 `DATABASE_URL`/`SUPABASE_URL` split (Part 5, "Blocker for Phase 4") are both
**still open** — see "Do not deploy before" below.

Every per-order send moved out of `main_service` and onto the durable event transport. `main_service` now
emits and nothing else; `agent_service`'s new `orderNotifications` skill does all the sending.

| File | State |
|---|---|
| `agent_service/src/skills/orderNotifications/skill.ts` | new — `alwaysOn: true`, `channel: "tech"` |
| `agent_service/src/skills/orderNotifications/trigger.ts` | new — the three flows + private `itemDisplayNames` |
| `agent_service/src/skills/orderNotifications/alert.ts` | new — `delivery-failed` / `no-recipients` / `null` |
| `agent_service/src/skills/orderNotifications/trigger.test.ts` | new — 17 tests |
| `agent_service/src/engine/types.ts` | + `alwaysOn?: true` on `SkillDefinition` |
| `agent_service/src/engine/triggerWorker.ts` | config lookup factored into `resolveFranchiseConfigs`, which short-circuits for `alwaysOn` |
| `agent_service/src/engine/triggerWorker.test.ts` | new — 5 tests |
| `agent_service/src/engine/registry.ts` | + `orderNotifications` |
| `agent_service/lib/clients.ts` | + `resend`, + `event` (`createBackendLog("agent_service")`) |
| `agent_service/vitest.config.ts` | + the root config's `@zorgo/*` aliases |
| `agent_service/src/health.ts` | + `notification_keys` (`RESEND_API_KEY`, `ZORGO_SITE_URL`) and `twilio_keys`, both non-critical |
| `agent_service/src/skills/cateringBrief/{skill,trigger}.ts` | stays cron-only; description corrected; own `new Resend(...)` → shared client |
| `packages/zorgo/backend/emails/order-confirmation.tsx` | moved from `main_service/lib/OrderConfirmationEmail.tsx` |
| `packages/zorgo/backend/index.ts` | +1 export line |
| `main_service/lib/utils.ts` | −166 lines: `sendOrderConfirmation` + `getItemDisplayNames` gone |
| `main_service/src/routes/{webhook,catering,orders}.ts` | all four send call sites deleted |

`npx tsc --noEmit` clean in both services; `packages/zorgo` shows only the pre-existing `logDiagnostics.ts`
TS2307. `pnpm test` from the repo root: **248 passed / 250**, the same 2 pre-existing `marketingConsent` /
`targeting` failures — re-proven with a `git stash -u` baseline of `2 failed | 226 passed (228)`, not by
inspection. `agent_service`'s own `pnpm test`: **22/22** (it had no test files before this phase).

### Decisions worth not relitigating

- **`cateringBrief` did not become event-triggered, and gained no `trigger.events`.** The plan's 4c left the
  split open and warned that the one thing that must not happen is both skills sending on
  `order.catering.requested`. `orderNotifications` owns every per-order send (staff brief + PDF, staff SMS,
  both customer emails); `cateringBrief` keeps only its cron digest. Its recipient lookup was *not* replaced
  with `subscribersForLocation` either — the digest deliberately spans every location and filters to
  `location_id == null`, and `subscribersForLocation` is keyed by a single location, so it does not fit. Its
  description was corrected instead: it no longer claims to send per-order.
- **The customer receipt hangs off `order.completed`, not `order.placed`.** The plan's flow list said
  `order.placed`, but that fires at `create-order.ts` *before* payment and no `charge` exists yet —
  `OrderConfirmationEmail` needs `subtotal/tax/tip/total`. `order.completed` is emitted at `webhook.ts:119`,
  which is the exact point `sendOrderConfirmation` used to be called from. `orderNotifications` therefore
  subscribes to three events, not four, and `order.placed` reaches no skill.
- **The charge comes off `order.charges`, not a fresh query.** `getOrder` already populates it
  (`orderUtils.ts:563`), so the skill picks the `CHARGE_STATUSES.SUCCESS` row from what it already fetched.
  No schema change to carry `chargeId` on the event.
- **`order.completed` for a catering order sends nothing.** Catering customers are receipted by the
  `order.catering.confirmed` flow. `webhook.ts` emits `order.completed` for catering orders too, so without
  this guard a catering customer gets two emails for one order. There is a test named for it.
- **No react-email template for the staff "catering confirmed" notice.** It is one sentence of inline HTML,
  marked `ponytail:`. The other three flows reuse the existing templates unchanged.
- **Customer emails go through `sendNotificationEmail` with a synthetic one-element `Recipient`**
  (`{email, channels:["email"]}`) rather than a second `resend.emails.send` path. One transport, one place
  that turns a failure into `errors`.
- **The skill hands the *same* recipient list to both transports and does no channel filtering of its own.**
  Consent lives in `subscribersForLocation`, channel selection in the transports. Pinned by a test.
- **`buildAlert` ranks `delivery-failed` above `no-recipients`.** An empty list with a failure must name the
  failure. Also pinned.
- **`alwaysOn` short-circuits before the `agent_skill_config` read entirely**, so an explicit
  `enabled: false` row cannot switch off a customer receipt. The test asserts the table was never queried,
  not just that the skill ran.
- **`agent_service/vitest.config.ts` needed the root config's `@zorgo/*` aliases.** The package's
  `./backend/*` → `./backend/*.ts` export map cannot resolve `@zorgo/backend/log`, which is a directory.
  Without the alias the skill's test file fails to collect.

### Behavior changes worth watching

- **An order whose franchise/location cannot be resolved now loses its customer receipt.** `webhook.ts`
  emits `order.paid`/`order.completed` only inside `if (franchiseId && locationId)`; `sendOrderConfirmation`
  used to run before that guard. The guard is load-bearing (a missing `franchiseId` fans a job out to every
  franchise on the platform), so the receipt rides on it. It already logs
  `[WEBHOOK] No franchise/location for order; paid+completed not logged` when this happens — watch that line.
- **Customer receipts and catering emails now depend on `agent_service` being up.** pg-boss persists the job,
  so a down `agent_service` means delayed, not lost. This is the accepted risk the plan records, now live.
- **Staff are notified on `order.catering.confirmed`.** That is new; previously only the customer was.
- The leading space in the staff catering-request subject (`" [Downtown] — New …"`, `backendCateringUtils.ts:64`)
  is gone, and `franchise_branding` is now read with `maybeSingle()` instead of `single()`, so a franchise
  with no branding row no longer errors into the catch.

### Do not deploy before

**Decided 2026-08-07: `vbckgqsphaytqchptzmb` is canonical for this branch.** Progress against the blocker:

1. ~~`agent_service` reads the wrong project~~ — **DONE locally.** Its `SUPABASE_URL` and `SUPABASE_SECRET_KEY`
   now point at `vbckg…`, reusing the `sb_secret_…` key `main_service` already had. Backup of the previous
   `.env` is in the session scratchpad. The same change is still needed on Railway.
2. ~~`ZORGO_SITE_URL` unset on `agent_service`~~ — **DONE locally** (`RESEND_API_KEY` was already present).
3. **`DATABASE_URL` still points at `dhnpo…` in both services** — i.e. the pg-boss queue runs on production
   while the data lives on the branch. The transport works because both services agree, but branch test jobs
   write rows into prod's `pgboss` schema. Needs the branch DB password (Supabase dashboard →
   `vbckgqsphaytqchptzmb` → Connect); the parent's password is not shared, confirmed by a failed connect.
   The `pgboss` schema already exists on `vbckg…`, so the move needs no migration.
4. Phase 2's ungated `[log] invalid payload` grep, which is still un-run.

### The branch project has no data to fan out to

Verified on `vbckg…` (it was branched `with_data: false`):

| Table | Rows |
|---|---|
| `franchises` / `locations` | 2 (`9001`, `9002`) / 3 (`9101`, `9102`, `9201`) |
| `permissions` | 8 |
| `auth.users` | 10, **0 with `phone_confirmed_at`** |
| `franchise_feature_config` | **0** |
| `user_settings` | **0** |
| `orders` / `customers` | **0 / 0** |
| `agent_skill_config` | 0 |

So `subscribersForLocation` returns `[]` for every location on this project today: no `user_settings` row
means no `catering_notify` prefs, and no `franchise_feature_config` row means no legacy emails to union in.
A catering request would correctly raise `no-recipients` and send zero staff emails. **Seed
`franchise_feature_config.catering.notification_emails` and at least one `user_settings` row before
concluding anything about fan-out.** Zero `agent_skill_config` rows is fine and is not a gate —
`orderNotifications` is `alwaysOn`, and even a non-`alwaysOn` skill runs on an empty config when no row
exists.

Phase 1's franchise 11 does not exist here; use `9001` / location `9101`.

### Not done — checkpoint 3's end-to-end run

The plan gates this checkpoint on: one requested order producing exactly one staff email, one SMS per
opted-in manager, and one customer email; re-delivering the same Stripe webhook and asserting nothing sends
twice; and a `[log] invalid payload` grep. **None of that has been run** — blocked on item 1 above.

SMS is expected to send nothing today and that is not a failure: nothing writes `catering_notify` until 4e,
so `subscribersForLocation` returns only legacy `franchise_feature_config` emails, which carry no `sms`
channel. `sendNotificationSms` returns early on an empty list, *before* its env check, so the unset
`TWILIO_MESSAGING_SERVICE_SID` will not raise a spurious `delivery-failed` alert until someone actually opts
in.

---

## Part 9: Worklog — Event-driven notifications, Phase 5 (DONE — deletions only, no behavior change)

Plan: `docs/notifications/plan-event-driven-notifications.md`, Phase 5. **The whole plan is now
implemented.** What remains open is verification, not code: Phase 2's `[log] invalid payload` grep and
checkpoint 3's end-to-end run, both still blocked on the `DATABASE_URL` item in Part 8's "Do not deploy
before". Phase 5 did not touch that.

The old HTTP bridge is gone. Every event now travels the pg-boss `AGENT_EVENTS` queue and nothing else.

| File | State |
|---|---|
| `main_service/lib/notifyZorgoEvent.ts` | **deleted** — zero call sites since Phase 2 |
| `packages/zorgo/universal/zorgoEvents.ts` | **deleted** — the second registry; `universal/index.ts` loses its `export *` |
| `packages/zorgo/backend/backendCateringUtils.ts` | **deleted whole** — the file *was* the two send functions (and the debug block); `backend/index.ts` loses its export line |
| `agent_service/src/routes/internal.ts` | `/zorgo-events` handler deleted; the router-level secret guard kept, with a comment saying why it now guards nothing |
| `agent_service/src/engine/registry.ts` | `emitZorgoEvent` **deleted** (the route was its only caller) + the now-unused `getBoss` import |
| `main_service/scripts/emit-agent-test.mjs` | repointed at `emitAgentEvent`; the 1500 ms sleep is gone |
| `bruno_requests/Agent/Emit agent test.bru` | **deleted** — posted to the deleted route |
| `docs/zorgo_backend/zorgo_agent/agent.md` | "Event triggers" rewritten: descriptors + `ACTIONABLE_EVENTS` + the queue, not `ZorgoEventNameSchema` + the HTTP POST |

`npx tsc --noEmit` clean in both services; `packages/zorgo` shows only the pre-existing
`logDiagnostics.ts` TS2307. `pnpm test` from the repo root: **248 passed / 250**, the same two
pre-existing `marketingConsent` / `targeting` failures as Part 8 — unchanged count, unchanged names.
`agent_service`'s own `pnpm test`: **22/22**.

### Decisions worth not relitigating

- **Four deletions the plan did not list.** It named three files and one handler; the transitive dead
  code was `emitZorgoEvent` (whose only caller was the handler), the `getBoss` import it left behind,
  the bruno request, and the doc paragraph. A grep for every deleted symbol now returns only the
  explanatory comment in `internal.ts`.
- **`backendCateringUtils.ts` went entirely, not partially.** The plan said "delete the send functions
  and the debug block at `:42-55`", which is the whole file — there was nothing else in it. The email
  templates and `generateCateringOrderPdf` it imported live in `backend/emails/` and `cateringPdf.tsx`
  and are imported directly by `orderNotifications` and `cateringBrief`; verified before deleting.
- **The `/internal` router survives with zero routes.** Per the plan: the guard is router-level, so
  keeping it means whatever lands there next is protected by default. This is deliberately dead code
  and is commented as such. If it is still empty next time someone is in this file, delete the router
  and drop `ZORGO_INTERNAL_SERVICE_SECRET` from `agent_service/src/health.ts:32` in the same change —
  the env var's only remaining consumer is that guard.
- **`emit-agent-test.mjs` was kept, not deleted.** It is the only way to fire `agent.test` — there is
  no `agent.test` descriptor and it is deliberately absent from `ACTIONABLE_EVENTS`, so the logger
  will never enqueue it. It is also what makes the Phase 1 durability check runnable, which is still
  un-run. It now `await`s `emitAgentEvent` directly, so the sleep that existed only to let a
  fire-and-forget call land is gone.
- **All four env vars stay, re-verified rather than assumed:** `AGENT_SERVICE_URL`
  (`gateway/src/middleware/forward.ts:7`, `main_service/src/health.ts:56`),
  `ZORGO_INTERNAL_SERVICE_SECRET` (the surviving guard + `agent_service/src/health.ts:32`), and
  `TWILIO_ACCOUNT_SID` / `TWILIO_MESSAGING_SERVICE_SID` in both `background_workers/src/health.ts:35-36`
  and `main_service/src/health.ts:43-44` — plus `agent_service/src/health.ts:42` and
  `notifications/transports.ts:54-55`, which is the consumer that settles the question.

---

## Reference

- Verification script for the OTP path (throwaway user, real OTP, asserts `phone_confirmed_at`, fails loudly if no OTP was required): `/tmp/claude-1000/-home-casey-Documents-GitHub-Zorgo/ef195d83-53e9-45ab-9ac5-2519da0f439a/scratchpad/verify-phone-otp.mjs`. Scratchpad — recreate it if gone rather than hunting for it.
- Auth logs for the branch are reachable via the Supabase MCP `get_logs` tool with `service: "auth"`; the response exceeds the token limit, so grep the saved file rather than reading it whole.
