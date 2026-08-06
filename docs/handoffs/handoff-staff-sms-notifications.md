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
| `403 invalid JWT: unable to parse or verify signature` | Used an `sb_secret_…`/`sb_publishable_…` key. This project's GoTrue admin endpoints need the **legacy JWT** keys (`eyJ…`). Also check the JWT's `ref` claim matches the branch, not prod. |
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

## Reference

- Verification script for the OTP path (throwaway user, real OTP, asserts `phone_confirmed_at`, fails loudly if no OTP was required): `/tmp/claude-1000/-home-casey-Documents-GitHub-Zorgo/ef195d83-53e9-45ab-9ac5-2519da0f439a/scratchpad/verify-phone-otp.mjs`. Scratchpad — recreate it if gone rather than hunting for it.
- Auth logs for the branch are reachable via the Supabase MCP `get_logs` tool with `service: "auth"`; the response exceeds the token limit, so grep the saved file rather than reading it whole.
