# Handoff — Staff catering notifications & SMS consent (branch `catering-v2`)

**Repo:** `/home/casey/Documents/GitHub/Zorgo` · **Git branch:** `catering-v2` · **Date:** 2026-08-06

**Supabase branch `catering-authorization-changes` = project ref `vbckgqsphaytqchptzmb`. Production is `dhnpoxorllfdobwftkyb` — do not query or migrate prod for this work.** The CLI's `supabase/.temp/project-ref` currently points at **prod**, so any `supabase config push` or `db push` run today hits production. Relink before using the CLI.

## The job

Let staff manage their own notification preferences — which locations they get catering-order alerts for, on email and SMS — with the SMS half tied to a real, revocable consent record. Migrations are applied **manually by the user via the Supabase website**; never auto-apply.

---

## Part 1 — Written, not yet applied or wired

Seven files. Typechecks clean in `main_service`; 5/5 tests pass via `npx vitest run packages/zorgo/universal/utils/userSettingsUtils.test.ts` **from the repo root** (the only `vitest.config.ts` is at the root — running from inside `packages/zorgo` fails on a missing setup file).

| File | State |
|---|---|
| `supabase/migrations/20260806040000_user_settings_prefs_and_sms_consent.sql` | **NOT APPLIED** |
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

## Part 3 — Twilio setup for staff alerts (NOT STARTED)

**Decision: send staff alerts from one Zorgo-owned number on the master account, not from per-franchise subaccounts.** The consent record is one row per user, global. Per-franchise senders would contradict it — an employee at three franchises would get texts from three unknown numbers — and each subaccount's A2P campaign is registered under a use case that operational staff alerts may not match. One Zorgo sender means one registration.

1. **Get off Twilio trial.** Trial accounts can only send to verified caller IDs and cannot register A2P.
2. **Buy a 10DLC number on the master account** — not inside a franchise subaccount.
3. **Register A2P 10DLC. Start this first; it is the long pole (days, not minutes).** Brand = Zorgo (EIN, address, contact). Campaign use case = **Low Volume Mixed**. Sample messages must be the actual catering alert text, and the opt-in description must describe the real mechanism: staff toggle it on in dashboard settings after verifying their number by OTP. A description that doesn't match reality is what gets rejected.
4. **Create a Messaging Service**, add the number to its sender pool, attach the campaign. Send with `messagingServiceSid`, not `from`.
5. **Advanced Opt-Out on**, and set the service's inbound webhook to `POST https://<main_service>/twilio/opt-out`. **Without this the staff STOP handler already merged in Part 1 is dead code and the system is non-compliant while appearing to work.**

---

## Part 4 — Code tasks (NOT STARTED, none begun)

### 4a. Extract the send core from `sendFranchiseSms`

`packages/zorgo/backend/messaging/sms.ts` bakes franchise scoping into every layer — `getFranchiseTwilioConfig` (`sms.ts:56`) resolves subaccount and number together, and `sendFranchiseSms` (`sms.ts:98`) takes a `franchiseId`. It **cannot send a Zorgo-sender staff alert as written.**

Extend rather than fork: pull the bottom half into `sendSms({ subaccountSid?, messagingServiceSid | from, to, body, force })` keeping the existing cost check and `SendSmsResult` shape, leaving `sendFranchiseSms` a thin resolve-then-call. The staff path calls the same core with master creds and no subaccount, so Twilio error handling stays in one place.

### 4b. Env + healthcheck

One new env var for the Zorgo Messaging Service SID — master API keys (`TWILIO_API_KEY_SID`/`TWILIO_API_KEY_SECRET`) already exist. Add it to the `twilio_keys` check at `apps/zorgo_backend/services/main_service/src/health.ts:38` (and the matching one in `background_workers/src/health.ts:30`) so a missing SID fails the healthcheck rather than a send.

### 4c. Secure `/twilio/opt-out`

Mounted above the auth middleware at `apps/zorgo_backend/services/main_service/src/server.ts:94`, public and unauthenticated, with **no Twilio signature validation**. That was low-stakes when it only touched `marketing_consent`; it now writes `user_settings`, so an unauthenticated POST of `From=<number>&Body=STOP` can silence any employee whose number the sender knows. A single Zorgo Messaging Service means a single Auth Token, which makes real `twilio.validateRequest` viable here — the thing per-franchise subaccounts made awkward. Do this properly rather than using a secret path segment.

### 4d. Send-side fan-out (explicitly deferred, not designed)

Nothing reads `user_settings` yet. Current recipients come only from `franchise_feature_config.catering.notification_emails`, at `packages/zorgo/backend/backendCateringUtils.ts:30` and `apps/zorgo_backend/services/agent_service/src/skills/cateringBrief/trigger.ts:47`. Unioning subscribers in is where the grant-intersection rule above gets enforced. **The user has not approved a design for this — do not start it without asking.**

### 4e. Dashboard UI (not started)

The settings surface at `apps/zorgo_site/app/(dashboard)/users/`. Display name lives in `auth.users.user_metadata`, written with `supabase.auth.updateUser({ data: { full_name } })` — deliberately **not** in `user_settings`, and never anywhere authorization is read from, since `user_metadata` is user-writable. Three sites already read it; nothing writes it yet.

### 4f. Loose thread

`notifications.manage_self` is declared at `packages/zorgo/universal/capabilities.ts:60` and granted to staff/manager/owner/rep (lines 83, 106) but **enforced nowhere**. Decide whether the preferences endpoint checks it or whether the capability should be deleted.

---

## Reference

- Verification script for the OTP path (throwaway user, real OTP, asserts `phone_confirmed_at`, fails loudly if no OTP was required): `/tmp/claude-1000/-home-casey-Documents-GitHub-Zorgo/ef195d83-53e9-45ab-9ac5-2519da0f439a/scratchpad/verify-phone-otp.mjs`. Scratchpad — recreate it if gone rather than hunting for it.
- Auth logs for the branch are reachable via the Supabase MCP `get_logs` tool with `service: "auth"`; the response exceeds the token limit, so grep the saved file rather than reading it whole.
