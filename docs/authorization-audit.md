# Authorization audit — 2026-07-26

Scope: whether authorization can move out of Postgres, and what per-franchise roles
(owner at franchise A, staff at franchise B) would cost. Covers the backend endpoint
surface, client-side Supabase access, the live RLS policy set, and external research.

**Provenance.** Findings marked ✅ were verified directly against the live database or
by reading the file. Findings marked 🔍 come from a repo-wide sweep and should be
spot-checked before acting. Nothing here has been fixed; this is a findings document.

---

## 1. Critical security findings

### C1 ✅ `POST /metrics` is unauthenticated and takes `franchiseId` from the body

- Gateway registers it at `gateway/src/index.ts:38`, above `app.use(auth)` at `:52`.
- main_service registers it at `main_service/src/server.ts:92`, above
  `createAuthMiddleware` at `:102`.
- `routes/metrics.ts` reads no auth context at all; `params.franchiseId` goes straight
  to the dispatcher, which serves revenue, AOV, order counts, and top customers.

Anyone on the internet can read any franchise's revenue by POSTing a franchise id.
**Fix first.** Move the route below the auth gate in both services and validate
`franchiseId` against `auth.franchiseIds`.

### C2 ✅ Ten tables are world-readable and world-writable

RLS is disabled and `anon` holds `SELECT, INSERT, UPDATE, DELETE, TRUNCATE` on:
`inventory_transactions` (1,179 rows), `device_activation_requests` (300),
`drawer_sessions`, `diagnostic_runs`, `diagnostic_orders`, `diagnostic_commands`,
`usage_vectors`, `item_servings_transactions`, `serving_size_transactions`,
`device_health`.

The anon key is hardcoded at `packages/zorgo/universal/constants.ts:3`, so it ships in
every bundle. Reads confirmed by executing as role `anon`; writes not attempted against
production but are permitted by the grants.

**Escalation path:** `device_activation_requests.device_secret_hash` is copied verbatim
into `devices.auth_secret_hash` by `/activate/approve`
(`main_service/src/routes/device-auth.ts:295`). An attacker rewrites that hash on a
pending request, staff approve the pairing normally, and the provisioned device
credential is the attacker's — then `/auth/device-token` yields a valid device token,
and device tokens bypass capability checks by design.

**Fix:** `revoke all on <these tables> from anon`. Device/site/dashboard tokens all carry
`role: "authenticated"`, so revoking `anon` alone should not affect POS/kiosk/KDS or the
ordering sites — confirm against the client inventory in §3 before applying.

### C3 ✅ main_service's auth middleware fails open

`main_service/src/middleware/auth.ts:18-21` — when `x-zorgo-auth-context` is absent it
calls `next()` and proceeds with no auth context. It rejects only a *bad* signature,
never a *missing* one. Safe only while main_service is unreachable except via the
gateway. Every `auth!.` assertion in the route files becomes a TypeError, not a 403, if
that assumption breaks.

### C4 ✅ agent_service performs no authorization

`agent_service/src/server.ts` mounts cors, json, health, alerts, internal — no gateway
auth-context parsing. `routes/alerts.ts:21` takes `franchiseId` from `req.query`. The
gateway requires a valid JWT to reach `/agent/*`, but any authenticated token can then
read, respond to, or dismiss alerts for **any** franchise. Responding executes skill
actions (sends email, mutates inventory).

### C5 🔍 Further unscoped endpoints

Reported by the sweep, not individually verified:

- `POST /connection-token` — mints a Stripe Terminal token for a client-supplied
  `locationId` with no membership check (`routes/connection-token.ts:9-20`).
- `POST /refund` — the single-charge branch at `routes/refund.ts:84` skips the
  `locationIds.includes(order.location_id)` check the other two branches perform.
- All 19 `/inventory/*` routes read no auth context; `POST /inventory/transaction`
  writes `location_id` and `franchise_id` verbatim from the body.
- `GET /devices` returns the entire fleet when the optional filter params are omitted.
- `POST /events/query` filters on a body-supplied `franchiseId`, unvalidated.
- `GET /get-monthly-report` — any authenticated token reads any location's revenue.
- `GET /menu/:franchiseId` — unguarded, unlike the equivalent `/franchise-info/*` routes.
- `/sales/*` and `/portal/users` check only `auth.userId`, never `portalRole`.

---

## 2. The numbers

| Backend surface | |
|---|---|
| HTTP endpoints, all services | 135 |
| Routes calling `requireCapability` | 8 — of which **1** is production (`POST /orders/:orderId/confirm`); 7 are dev probes |
| Routes guarded only by coarse gateway auth | ~52 |
| Routes with ad-hoc franchise/location checks | ~41 |
| Would need per-franchise resolution | **89** |
| …of which take the franchise **from the client today** | **34** |

| Client-side Supabase | |
|---|---|
| Direct call sites outside the backend | ~180 across 44 tables |
| Running in browser / on-device with the anon key | ~174 |
| Writes (insert/update/upsert/delete) | 84 |
| Tables under RLS-enforced realtime | 6 |
| Stores that fetch directly from Postgres | 20 of 27 |
| Worst single file | `zorgo_site/stores/slices/MenuManagementStore.ts` — 39 sites, 36 writes |

| Live RLS ✅ | |
|---|---|
| Policies | 205 across 67 tables |
| **All** policies are `PERMISSIVE` (OR'd) | 205 |
| Policies joining the `permissions` table | 25 |
| Policies using the JWT claim helpers | 5 |
| Tables with RLS on but zero policies (backend-only) | 33 |
| Tables with RLS off + anon grants | 10 (see C2) |
| Policies checked into `supabase/migrations/` | **7 of 205** |

---

## 3. Can authorization leave Postgres?

**Not entirely, and not soon.** ~174 client call sites query Supabase directly with a
public anon key; RLS is their only enforcement. Six tables depend on RLS for realtime.
Dropping RLS today would expose `orders`, `customers`, `charges`, `permissions`,
`drawer_sessions` and ~40 more. The order is forced: re-point call sites at gateway
endpoints first, drop RLS second. `apps/restaurants/zestia` is the proof-of-pattern —
the one app already fully on the gateway path.

**But the goal splits in two, and the valuable half is cheap:**

- **(a) Authorization *logic* out of SQL** — achievable now, and most of the value.
- **(b) Postgres enforces nothing** — months of work; not the place to start.

✅ **All 205 policies are `PERMISSIVE`, so adding a policy can only widen access, never
narrow it.** Per-franchise roles are therefore *unimplementable* in RLS as it stands —
which settles the design question: roles must live in TypeScript.

**Target split:**

| Layer | Job | Never |
|---|---|---|
| Gateway | Authenticate, mint auth context | Capability decisions |
| Service | All capability decisions, `can(auth, cap, franchiseId)` | Trust a client-supplied franchise id |
| RLS | Tenant isolation only — "is this row in a franchise you belong to" | Encode roles or capabilities |
| UI | UX only | Be treated as security |

Converting the 25 `permissions`-joining policies to claim-based membership checks makes
the per-franchise migration touch **zero** RLS policies.

**On the version-control objection:** RLS policies are DDL and version-control as well as
tables do. The real problem is that migrations are applied by hand through the Supabase
website, so `supabase/migrations/` is a record of intent, not the mechanism — hence 7
policies in the repo against 205 live. Three of the 5 JWT-helper policies are named
"JWT franchise access can read franchise branding" while sitting on `locations`,
`promotions`, and `location_tables`. Dumping all 205 into a checked-in migration is
step zero regardless of direction.

**Research verdict** (sources in the session transcript): keep RBAC in the existing
table; do **not** adopt OpenFGA/Oso/Cerbos/Permit at 30 users and 16 tenants; do **not**
adopt the Supabase custom access token hook (it would fork `reducePermissions` into SQL —
this was prototyped and reverted); do **not** retrofit composite `(tenant_id, id)` keys;
do **not** adopt one-active-org tokens (a `{franchiseId: role}` map is ~300 bytes at your
scale, and the dashboard is cross-franchise by design).

---

## 4. Per-franchise roles: model and cost

✅ **The current model cannot express it, and the bug is live.** `ResolvedAccess.ztechRole`
is one role applied across all of `franchiseIds`. `reducePermissions` takes the last row
per scope from a query with no `ORDER BY`. Live data: 52 rows / 29 users; 4 users hold
multiple franchise rows; user `fd082ac7` holds **7 rows with two distinct roles**
(`admin` and `owner`). Invisible today only because both are wildcards.

Also: 26 of 52 rows are `role='device'`, which the view classifies as `scope = null` —
half the table is a different principal type.

**Target shape** — one row per (user, franchise):

```sql
permissions (user_id, franchise_id, role, location_ids int[], overrides jsonb,
             unique (user_id, franchise_id))
portal_access (user_id primary key, role)
```

`ResolvedAccess` becomes `{ franchises: Record<number, {role, locationIds?, overrides?}>,
portalRole? }`; `franchiseIds`/`locationIds`/`fullAccessFranchiseIds` become derived.
`reducePermissions` stops existing. Backfill is 21 franchise rows + 5 portal rows.

**The dominant cost is `can()`, not the table.** It needs a franchise argument, and that
franchise must come from the resource — never from client input (OWASP API1:2023 BOLA).
34 endpoints take it from the client today. `requireCapability` needs a franchise
extractor per route, which means a resource lookup before the check on most of them.

**Reference implementations already in the repo:** `assertLocationAccess`
(`routes/recommendations.ts:38-55`, and the same pattern in `component_rec.ts`,
`simultaneous-recommendations.ts`) and `resolveDeviceScope` (`device-health.ts:28`).
Generalize these rather than inventing something new. `routes/_template.ts` is the file
every new route is copied from and is **not mounted** — update it early.

🔍 **Device tokens are currently more privileged than staff** on any capability-guarded
route: `requireCapability` short-circuits with `if (auth?.type === "device") return next()`
(`packages/zorgo/universal/capabilities.ts:261`). Give devices a real narrow capability
list at mint time (`gateway/src/routes/auth.ts:26-91`) instead of a bypass.

---

## 5. Sequence

0. **Fix C1–C4.** Independent of everything below.
1. **Check in all 205 RLS policies** as a migration. Nothing is reviewable until this exists.
2. **Cut dashboard tokens 8h → 15m** (`gateway/src/routes/auth.ts`). `AuthStore.getToken()`
   already re-mints at `exp − 60s`, so this is close to a constant change. It bounds the
   privilege-revocation window and is a prerequisite for step 5.
3. **Make `franchiseId` a required parameter on `can()`**, implemented to ignore it at
   first. Behaviour stays byte-identical; the compiler produces the complete call-site
   inventory. Largest, least risky step — do it while semantics are still the old ones.
4. **Reshape the table** (§4) and write both the map and the flat role, old one authoritative.
5. **Shadow-evaluate:** compute both answers, return the old one, log disagreements.
   Run until quiet.
6. **Flip per capability, most dangerous first** — `orders.refund`, `staff.manage`,
   `menu.edit` before `orders.view`. Each flip independently revertible.
7. **Remove the flat role**, drop `permissions_scoped`, delete the old columns (ZOR-382).
8. Convert the 25 `permissions`-joining policies to claim-based membership.

Never widen access as an intermediate step; the window between backfill and tighten is a
live escalation.

---

## 6. Open items not yet actioned

- 🔍 Gateway and main_service disagree on public routes: main_service exposes
  `/twilio/opt-out` publicly, the gateway does not, so Twilio's STOP webhook 401s.
- 🔍 `POST /auth/validate-stripe-key` is unauthenticated and registered before the rate
  limiter — usable as a Stripe key oracle.
- 🔍 `locationUtils.ts:238` still infers ownership from `location_id IS NULL`, the exact
  bug fixed in SQL by `20260723_permissions_scope_shim.sql:36-38`. The TypeScript copy
  was never updated, so a manager passes this owner check.
- 🔍 `GET /customers` uses `auth.franchiseIds[0]` / `locationIds[0]` — already wrong for
  multi-franchise users.
- ✅ No table has `FORCE ROW LEVEL SECURITY` (99 with RLS where the owner bypasses).
  Low priority: `anon`/`authenticated` are not owners, and `service_role` bypasses regardless.
- Move the `/dev/access/*` matrix from Bruno into CI, especially the raw-Supabase-token
  401 check that pins `issuer: "zorgo-gateway"`.

---

## 7. State of the working tree at audit time

Shipped this session (independent of the above): middleware rewrite in `zorgo_site`
(239 → 79 lines), `resolveAccess()` in `packages/zorgo/universal/utils/access.ts`
consolidating three copies of the permissions read, dead dev-host code removed from
middleware / `RootShell` / auth callback, `/catering/confirm` public-exception fix,
dropped-session-cookie fix on redirects.

Prototyped and **reverted**: the Supabase custom access token hook. Research and the
per-franchise requirement both argue against putting role resolution in SQL.
