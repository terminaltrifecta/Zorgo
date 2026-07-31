# Authorization audit — 2026-07-26 (last updated 2026-07-30)

> **This is a session log, not the API reference.** `hasAccess`, `can`, `canPage`,
> `canReachLocation` and `useCan` below are all names of things that were folded into a
> single `authorize()` on 2026-07-30; `requireAccess` moved to `@zorgo/backend/gatewayAuth`.
> The findings and the reasoning still hold — read the shape of the system off
> [authentication.md](./authentication.md) § Enforcement, not off the identifiers here.

Scope: whether authorization can move out of Postgres, and what per-franchise roles
(owner at franchise A, staff at franchise B) would cost. Covers the backend endpoint
surface, client-side Supabase access, the live RLS policy set, and external research.

**Provenance.** Findings marked ✅ were verified directly against the live database or
by reading the file. Findings marked 🔍 come from a repo-wide sweep and should be
spot-checked before acting.

**Status.** C1, C3 and C4 are fixed in code (committed as `d54a9682`). C2 is closed — both
revokes are live, and they now live in the schema dump rather than as standalone migrations
(see 2026-07-28 in §8). The `DROP TABLE` migration is no longer deferred: `diagnostics.ts`
is deleted on this branch, so the code and both drop migrations merge together. Everything
else is still a finding. Each fixed item keeps its original text and
carries a `**Fixed`** note — §8 is the full session log, and is the place to start from in
a fresh session.

⚠️ **Everything past C2's two revokes is applied to the branch database only.** Production
still has the old `permissions` shape, `anon` `TRUNCATE` on 100 tables and `anon` `CREATE`
on `public`. None of it reaches production until `catering-v2` merges.

⚠️ **Two exceptions to that, both code rather than schema, both unfixed in production
today.** The `refund.ts` BOLA (§5) is a live hole in the running system, patched only on
`catering-v2`. And the first per-franchise capability flip (§6 step 6) **removes** refund
from dashboard `staff` at merge — the only behaviour change in this branch that a user could
notice. Neither is a database change; both ship the moment the branch merges. The second flip
(`catering.confirm`, 2026-07-29) is behaviour-neutral by contrast, so that "only" still holds.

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

**Fixed 2026-07-27.** Dropped the public `/metrics` line from the gateway (the catch-all
below the auth gate already forwards it), moved the main_service registration below
`createAuthMiddleware`, and added the scope check to `routes/metrics.ts`: `franchiseId`
must be in `auth.franchiseIds`, or the caller must hold a `portalRole`. Fleet-wide
metrics (`fleet_health`, `event_histogram`) carry no franchise to check and are therefore
portal-only. `MetricRequestSchema.franchiseId` is `string | number`, so the check coerces
with `Number()` before comparing. `TelemetryStore` is the only caller and already goes
through `apiFetch`, which attaches the token — the dev portal is unaffected.

Still franchise-level only: a location-scoped manager can omit `locationId` and pull
franchise-wide revenue. That needs §4's per-location resolution, not a patch here.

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

**Written 2026-07-27.** Three migrations:

- ✅ `**20260727_revoke_anon_grants.sql` — APPLIED 2026-07-27.** Revokes `anon` on the
seven tables that survive. The unauthenticated hole, including the
`device_activation_requests` escalation path, is closed.
- ✅ `**20260727_revoke_anon_diagnostics.sql` — APPLIED 2026-07-28.** Revokes `anon` on
the three `diagnostic_*` tables. Safe and merge-independent: `diagnostics.ts` reads them
through `createBackendSupabase` (service role, bypasses grants) and no client references
them, so the grant protected nothing. **C2 is closed.** Both revoke files now live in
`supabase/migrations_archive/`; the statements are reproduced at the end of the
`20260728220927_remote_schema.sql` baseline (see 2026-07-28 in §8).
- ✅ `20260729000300_drop_diagnostics.sql` — **applied to the branch 2026-07-28.** Drops
`diagnostic_runs`, `diagnostic_commands`, `diagnostic_orders`. Was deferred while
`routes/diagnostics.ts` still read them; that file is deleted on this branch, so the code
and the drop merge as one unit. Renamed out of `migrations_archive/` for the 14-digit
ordering the branch runner needs.

✅ Verified against the live database before writing them:

- `authenticated` holds **identical** grants to `anon` on all ten tables, and device
tokens carry `role: "authenticated"` (`gateway/src/routes/auth.ts:70`). Nothing
legitimate reads these as `anon`.
- `device_activation_requests` has **zero** client-side references — all 13 are in
`main_service/src/routes/device-auth.ts` or `gateway/src/routes/auth.ts`. An
unprovisioned POS has no credential, so pairing goes through the gateway's public
`/device-auth/activate/*` routes and main_service writes with the service key. That is
the correct pattern for anything pre-auth: a public gateway route holding the service
key, never a table grant — a grant cannot tell "device requesting activation" apart
from "attacker rewriting a pending request", which is this finding's escalation path.
- `device_health` is not written by unauthenticated devices. Of the last two days:
12,283 `offline`, 1,562 `degraded`, 393 `healthy`. The `offline` rows come from the
pg_cron job `SELECT mark_offline_devices()` (every 5 min), a plpgsql function owned by
`postgres` that ignores grants entirely. The `healthy`/`degraded` rows come from
**one** device — 697, "Tauri Kitchen Display" at location 3 — running a build older
than this repo. Current KDS reports through `HealthStore` → `apiFetch("/device-health")`
→ main_service, which writes `health`, not `device_health`. `20260701_health_table.sql`
already calls `health` canonical and `20260706_drop_interactions.sql` carries a
commented-out `DROP TABLE device_health` pending ZOR-280.
- The diagnostics feature never went live: 7 runs / 19 commands / 6 orders, nothing
written since 2026-04-29, and **no UI calls the endpoints**.

~~**Blocks the drop migration:** `main_service/src/routes/diagnostics.ts` (429 lines) is the
only remaining reader of those three tables and must be deleted along with its `server.ts`
registration.~~ **Deleted 2026-07-28** (`f011bb9b`), with its `server.ts` registration. It
was also the last reader of `permissions.location_id`, so deleting it on the branch rather
than after the merge dissolved both merge gates at once.

### C3 ✅ main_service's auth middleware fails open

`main_service/src/middleware/auth.ts:18-21` — when `x-zorgo-auth-context` is absent it
calls `next()` and proceeds with no auth context. It rejects only a *bad* signature,
never a *missing* one. Safe only while main_service is unreachable except via the
gateway. Every `auth!.` assertion in the route files becomes a TypeError, not a 403, if
that assumption breaks.

**Fixed 2026-07-27.** A missing header is now a 401. Verified safe first: `forward.ts`
always signs (even for public routes, where it signs `{}`), and the gateway is the only
consumer of `MAIN_SERVICE_URL`, so nothing else reaches main_service. Public routes are
registered above the middleware and never touch it.

The principle worth keeping: network position is not a credential. The old code trusted
an unsigned header because main_service was "private-network only" — the fix was to stop
trusting the network, not to isolate it harder.

### C4 ✅ agent_service performs no authorization

`agent_service/src/server.ts` mounts cors, json, health, alerts, internal — no gateway
auth-context parsing. `routes/alerts.ts:21` takes `franchiseId` from `req.query`. The
gateway requires a valid JWT to reach `/agent/*`, but any authenticated token can then
read, respond to, or dismiss alerts for **any** franchise. Responding executes skill
actions (sends email, mutates inventory).

**Fixed 2026-07-27.** New `agent_service/src/middleware/auth.ts` exporting `gatewayAuth`,
mounted on `/alerts` only — `/internal` keeps its own shared-secret guard because
main_service calls it directly, out of band, via `lib/notifyZorgoEvent.ts`. `server.ts`
gained a `GATEWAY_SECRET` boot check next to the existing `PORTAL_URL` one. All three
alert routes now check franchise membership: the list against the query param,
respond/dismiss against the fetched `alert.franchise_id`.

⚠️ The membership check is a **local `inFranchise` helper in `routes/alerts.ts`** — the
thirteenth hand-rolled copy of this check in the codebase. It should become the shared
guard in §5; this is the concrete debt C4 left behind.

🔍 Found while fixing this, **not fixed**: `AgentAlertStore.ts:186,210` call
`${API_BASE_URL}/alerts/:id/respond|dismiss` with raw `fetch` and no `Authorization`
header. The gateway only routes agent_service under `/agent/`*, so these fall through to
main_service's catch-all and 404 today — respond/dismiss are already broken from both the
POS and the dashboard. They should use `apiFetch` against `/agent/alerts/:id/...`. The
new guard therefore regresses nothing, but it also won't be exercised until this is fixed.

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


| Backend surface                                        |                                                                                                                                                                                                                  |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP endpoints, all services                           | 135                                                                                                                                                                                                              |
| Routes calling `requireAccess` as middleware        | 17 — **10** production (`franchise-info` ×4, `integrations` ×5, agent_service's alert list) + 7 dev probes. All 10 are the **tenant** half; the capability half's only middleware site is the probe matrix, because both real enforcement sites must fetch the resource before they can name a franchise and so call `can()` in-handler |
| Routes guarded only by coarse gateway auth             | ~52                                                                                                                                                                                                              |
| Routes with ad-hoc franchise/location checks           | ~41                                                                                                                                                                                                              |
| Files hand-rolling the tenant check ✅                  | **0** — was 13. Three took `requireAccess` as middleware; the other ten call the extracted `hasAccess` predicate in-handler, because each fetches its resource before it can name a franchise (`4a287fd2`) |
| Would need per-franchise resolution                    | **89**                                                                                                                                                                                                           |
| …of which take the franchise **from the client today** | **34**                                                                                                                                                                                                           |



| Client-side Supabase                             |                                                                         |
| ------------------------------------------------ | ----------------------------------------------------------------------- |
| Direct call sites outside the backend            | ~180 across 44 tables                                                   |
| Running in browser / on-device with the anon key | ~174                                                                    |
| Writes (insert/update/upsert/delete)             | 84                                                                      |
| Tables under RLS-enforced realtime               | 6                                                                       |
| Stores that fetch directly from Postgres         | 20 of 27                                                                |
| Worst single file                                | `zorgo_site/stores/slices/MenuManagementStore.ts` — 39 sites, 36 writes |



| Live RLS ✅                                          |                                                                                                                  |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Policies                                            | 205 across 67 tables                                                                                             |
| **All** policies are `PERMISSIVE` (OR'd)            | 205                                                                                                              |
| Policies joining the `permissions` table            | 25                                                                                                               |
| Policies using the JWT claim helpers                | 5                                                                                                                |
| Tables with RLS on but zero policies (backend-only) | 33                                                                                                               |
| Tables with RLS off + anon grants ✅                 | **0** — was 10; 7 revoked 2026-07-27, the 3 `diagnostic_`* on 2026-07-28 (see C2)                                |
| Policies checked in ✅                               | **205 of 205** — originally `20260727_baseline_rls_policies.sql` (now archived); the live record is the `20260728220927_remote_schema.sql` baseline dump |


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


| Layer   | Job                                                                | Never                                |
| ------- | ------------------------------------------------------------------ | ------------------------------------ |
| Gateway | Authenticate, mint auth context                                    | Capability decisions                 |
| Service | All capability decisions, `can(auth, cap, franchiseId)`            | Trust a client-supplied franchise id |
| RLS     | Tenant isolation only — "is this row in a franchise you belong to" | Encode roles or capabilities         |
| UI      | UX only                                                            | Be treated as security               |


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

`ResolvedAccess` becomes `{ franchises: Record<number, {role, locationIds?, overrides?}>, portalRole? }`; `franchiseIds`/`locationIds`/`fullAccessFranchiseIds` become derived.
`reducePermissions` stops existing. ✅ Backfill is **21 franchise rows + 6 portal rows**
(21 before the collapse, 20 after; 4 portal `admin` + 2 `rep`). Corrected 2026-07-28 —
earlier revisions of this section said 5 portal rows.

**Written 2026-07-27, not yet applied** — `20260728230000_permissions_per_franchise.sql`,
plus the `franchises` map on `ResolvedAccess`. Three corrections to the plan above, all
from reading the live data (details in §8):

- **No `portal_access` table.** At 6 rows the split costs a table, its policies, and
rewrites in `portal.ts`, `dev_portal/middleware.ts` and `portal/layout.tsx`, for no
behaviour change. A partial unique index scoped to franchise rows gives the same
invariant. The table holds three principals; splitting one out is half a cleanup.
- **The 26 device rows are deleted, not migrated.** Nothing writes them and
`device_locations` already reproduces them. That removes the third principal, which is
what let `location_id` be replaced outright rather than shadowed.
- **`reducePermissions` survives** for now. It has to: step 5 needs both answers computed
from the same rows, and the flat one stays authoritative until step 6 flips. (Step 5 turns
out to prove nothing on current data — see §6.)

⚠️ **The reshape drops referential integrity on locations, and nothing replaces it.**
`location_id` carries `my_permissions_location_id_fkey → locations(location_id) on delete
cascade`: delete a location today and every permission row scoped to it disappears with
it. An `int[]` cannot hold a foreign key, so after the drop `location_ids` can retain ids
of locations that no longer exist, indefinitely. A dangling id is a grant to a location
that is gone — harmless while ids are never reused, an access grant to the wrong
restaurant if they ever are. `locations.location_id` is `generated **by default** as
identity`, so the sequence never reissues an id on its own — but `by default` (not
`always`) permits an insert that supplies one explicitly, so reuse takes a deliberate act
rather than being structurally impossible. That is why this is a correctness debt rather
than a finding.
The options are a trigger on `locations` delete that rewrites the arrays, a periodic
sweep, or filtering unknown ids at read time in `reducePermissions`.
Found 2026-07-28 while dry-running the reshape.

✅ **Resolved the same evening — the trigger, in `20260729000200_prune_deleted_location_ids.sql`.**
Read-time filtering was the cheaper-looking option and is the wrong one: `resolveAccess`
reads `permissions` alone, so filtering unknown ids means a `locations` query on every
dashboard page load, and it leaves the stale grant in the row where the next reader can
still find it. The trigger reproduces the old cascade exactly — a row scoped to several
locations loses one element, a row scoped only to the deleted location is **deleted**.
That last part is the trap: emptying the array would not narrow the grant but widen it,
because `reducePermissions` reads both `NULL` and `'{}'` as full franchise
(`capabilities.ts:202`, `locationUtils.ts:100`), so the last location disappearing would
promote a location-scoped manager to the whole franchise. `security definer`, so pruning
does not depend on whether the user deleting the location can see the affected rows under
RLS. Three cases are pinned in `supabase/tests/rls_permissions_scope.sql`.

This also stopped being theoretical along the way: `deleteLocation()`
(`locationUtils.ts:207`) is a hard delete reachable from two dashboard screens
(`configure-location/page.tsx:183`, `franchise-details/components/LocationModal.tsx:170`),
not an admin-only path.

**The dominant cost is `can()`, not the table.** It needs a franchise argument, and that
franchise must come from the resource — never from client input (OWASP API1:2023 BOLA).
34 endpoints take it from the client today. `requireAccess` needs a franchise
extractor per route, which means a resource lookup before the check on most of them.

**Reference implementations already in the repo:** `assertLocationAccess`
(`routes/recommendations.ts:38-55`, and the same pattern in `component_rec.ts`,
`simultaneous-recommendations.ts`) and `resolveDeviceScope` (`device-health.ts:28`).
Generalize these rather than inventing something new. `routes/_template.ts` is the file
every new route is copied from and is **not mounted** — update it early.

🔍 **Device tokens are currently more privileged than staff** on any capability-guarded
route: `requireAccess` short-circuits with `if (auth?.type === "device") return next()`
(`packages/zorgo/universal/capabilities.ts:285`). Give devices a real narrow capability
list at mint time (`gateway/src/routes/auth.ts:26-91`) instead of a bypass.

---

## 5. Unifying the authorization layer

Authentication and authorization are separate jobs, and only one of them is shared today.

**Authentication is done and now has one implementation.** `verifyGatewayAuth`
(`packages/zorgo/backend/gatewayAuth.ts`, added 2026-07-27) verifies the HMAC-signed
context the gateway forwards and returns `AuthContext | null`. main_service's hono
middleware and agent_service's express middleware both call it; the framework-specific
parts (`c.set("auth")`, `req.auth`, `event.context`) stay in each service. Five tests
cover valid / missing / wrong-secret / tampered-payload / well-signed-non-context.

**The capability half of authorization is shared but barely used.** `requireAccess`
(`packages/zorgo/universal/capabilities.ts:254`) is structurally typed so the package
stays hono-free. It lives in `universal/` rather than `backend/` deliberately —
`zorgo_site/hooks/use-can.ts` calls the same `can()` against the same capability ids, so
UI and server cannot drift. It guards **one** production route.

**The tenant half is not shared at all** — thirteen files hand-roll it (see §2). That is the
inversion to fix: the shared guard protects almost nothing, while the check that protects
everything is copy-pasted thirteen ways.

✅ **Closed 2026-07-28 (`4a287fd2`).** Every hand-rolled tenant check now runs through one
predicate. The route-shaped sites took the middleware — `franchise-info` (4 routes),
`integrations` (5 copies), agent_service's alert list. The rest could not, and the reason
generalises: **they fetch the resource before they can name its franchise**, so a guard
mounted in front of them would fetch it a second time. `refund` would have paid for
`fetchOrder` — the deepest select in the service — twice per refund.

So the extraction went the other way. `requireAccess` already computed a predicate
internally; that predicate is now exported as `hasAccess(auth, { franchiseId?, locationId?,
portal? })` and the in-handler sites call it directly. Scopes are OR'd and an empty scope is
`false`, so an unresolvable resource is refused rather than skipping the check. The
middleware is a thin wrapper over the same function, so there is one rule in two shapes
rather than two rules.

**No `locationOf` counterpart was built.** The plan above wanted one for the three
`assertLocationAccess` copies, but nothing needs it: every location-scoped site names its
location from a row it has already fetched, so it wants the predicate, not a guard. Those
three byte-identical copies collapsed into `main_service/lib/locations.ts`
`canReachLocation`. Four hand-rolled `auth.type === "dashboard" && auth.portalRole != null`
globals became `portal: true`; only dashboard tokens ever carry `portalRole`, so the type
half was dead.

⚠️ **The pass found a live BOLA.** `refund.ts` ran its tenant check inside two of its three
branches. The third — single-charge refund, `POST /refund` with a `chargeId` — had **none**,
so any authenticated caller could refund any charge on any order in the system regardless of
franchise. One check hoisted above all three branches closes it. Unlike the rest of this
document that is a production hole, not a branch-only one, and it is fixed only on
`catering-v2` until the merge.

### The answer is to extend `requireCapability`, not add a sibling

**Built 2026-07-28 as `requireAccess`, with an options object rather than a second
positional parameter** (`67095ce6`):

```ts
requireAccess({ capability?, franchiseOf?: (c) => number | null | Promise<…>, portal? })
```

The plan below wrote `franchiseOf` as an extra argument to `requireCapability`, which
assumed every guarded route has a capability to name. Most do not — `franchise-info` and
`integrations` are pure tenant checks — and those call sites would have had to pass a
load-bearing `null` capability. Both halves are therefore optional, and the guard is still
one function, which is what the argument below is actually defending. `portal` is opt-in
per route so that converting a route cannot silently widen it to Zorgo staff; two of the
converted routes want that allowance and the rest do not. Device tokens keep the
capability bypass and are now held to the tenant check — they carry `franchiseIds`, so
nothing in the field changes.

The original plan, which the above supersedes:

```ts
requireCapability(capability, franchiseOf?: (c) => Promise<number | null>)
```

`franchiseOf` derives the franchise **from the resource** — never from client input
(OWASP API1:2023 BOLA) — and a `null` return is a 403. The comparison itself is one line,
which is exactly why twelve files each wrote their own. What a shared guard buys is that
the check becomes impossible to *forget*, fails closed when the resource cannot be
resolved, and gives one place to change when `can()` grows its franchise argument.

A second function taking the same JWT and the same capability list would just be
`requireCapability` with a different name, and the two would drift.

**Two prerequisites, or the guard is theatre:**

1. `requireAccess` short-circuits device tokens — `if (auth?.type === "device") return
  next() `(`capabilities.ts:285`). Every guard built on it inherits the bypass.
   ⚠️ **Still true of the capability half, and deliberately not of the tenant half.**
   Device tokens carry `franchiseIds`, so `franchiseOf` applies to them normally; the
   bypass is now scoped to `can()` rather than to the whole guard. §4's item — give devices
   a real narrow capability list at mint time — is unchanged.
2. ~~`can(ctx, capability)` takes no franchise. Step 3 below must land first~~ —
  **superseded.** Step 3 was skipped (see §6) and the tenant half never calls `can()`, so
   it shipped 2026-07-28 without it. What the prerequisite was really protecting against
   still stands, one step later: the *capability* half cannot consult the franchises map
   until a route supplies a franchise alongside a capability, which is §6 step 6's actual
   blocker.

### The express binding ✅ done 2026-07-27

`requireAccess`'s structural typing was built for exactly this and needed only an
adapter: hono passes `(c, next)` with `c.get`/`c.json`, express passes `(req, res, next)`.
`requireAccessExpress` in `packages/zorgo/backend/gatewayAuth.ts` maps between them —
it constructs the `c`-shaped object and delegates, so there is one guard, not two. Three
tests cover pass / 403-without-capability / 403-without-auth-context.

**Correction to the original plan: this does not let agent_service drop `inFranchise`.**
The two are different checks. `inFranchise` is *tenant* (`auth.franchiseIds.includes(x)`);
`requireAccess`'s capability half is `can(auth, cap)`, which takes no franchise. Nothing in
agent_service is capability-gated today, so the binding ships with no call site — it is
the adapter waiting for `franchiseOf`, not a replacement for the hand-rolled check. The
thirteen copies of the tenant check survive until the `franchiseOf` extension lands after
sequence step 3.

Worth noting for that step: the tenant half is *not* blocked on step 3. A `franchiseOf`
guard is `auth.franchiseIds.includes(await franchiseOf(c))` — it never touches `can()`, so
building it now would be a pure refactor of what those thirteen files already do, with no
semantic change and no shadow period needed. The step-3 prerequisite binds only the
capability half. Deferring it is a sequencing choice, not a constraint.

### Where each piece ends up


| Layer                  | Function                             | Lives in                                          |
| ---------------------- | ------------------------------------ | ------------------------------------------------- |
| Authenticate           | `verifyGatewayAuth`                  | `@zorgo/backend/gatewayAuth` ✅ done               |
| Bind to framework      | hono middleware / express middleware | each service ✅ done                               |
| Authorize — capability | `can` / `requireAccess`              | `@zorgo/universal/capabilities` (exists, 1 route) |
| Authorize — tenant     | `requireAccess({ franchiseOf })`     | same function ✅ done 2026-07-28                   |
| Express adapter        | `requireAccessExpress`               | `@zorgo/backend/gatewayAuth` ✅ done               |


Generalize the existing `assertLocationAccess` (`routes/recommendations.ts:38-55`) and
`resolveDeviceScope` (`device-health.ts:28`) into `franchiseOf` implementations rather
than inventing a new shape. Update `routes/_template.ts` early — it is what every new
route is copied from, and it is still not mounted.

---

## 6. Sequence

0. **Fix C1–C4.** Independent of everything below. ✅ C1/C3/C4 done 2026-07-27 (`d54a9682`);
  C2's revokes applied 2026-07-27/28, its drop deferred to the `catering-v2` merge.

0b. **Add the express binding** (§5). ✅ done 2026-07-27. Small, independent, stops C4's
   hand-rolled check from setting a precedent.

1. **Check in all 205 RLS policies** as a migration. Nothing is reviewable until this exists.
  ✅ done 2026-07-27 — `20260727_baseline_rls_policies.sql`, since moved to
   `migrations_archive/`; the `20260728220927_remote_schema.sql` baseline now carries the
   policies and is what the branch database replays.
2. **Cut dashboard tokens 8h → 15m** (`gateway/src/routes/auth.ts`). `AuthStore.getToken()`
  already re-mints at `exp − 60s`, so this is close to a constant change. It bounds the
   privilege-revocation window and is a prerequisite for step 5. ✅ done 2026-07-27.
3. ~~**Make `franchiseId` a required parameter on `can()`**, implemented to ignore it at
  first.~~ **Skipped 2026-07-27.** The premise did not survive contact: the step exists to
   make the compiler enumerate `can()`'s call sites, and there are **five** non-test ones
   (`capabilities.ts:264`, `access-check.ts:51`, `zorgo_site/middleware.ts:76`,
   `hooks/use-can.ts:18`, `zorgo_site/utils/access.ts:36`). Not one has a franchise to
   pass, so all five would pass `null`, and once the parameter exists the compiler will
   not flag them again at step 6 — the inventory it buys is one grep. Threading a dead
   parameter through `useCan`'s public signature costs more than it returns. The
   `franchiseOf` extension in §5 is not blocked by this: it never calls `can()`.
4. **Reshape the table** (§4) and write both the map and the flat role, old one
  authoritative. ✅ code + migration written 2026-07-27, ✅ dry-run against production data
   2026-07-28, ✅ **applied to the branch database 2026-07-28** along with the
   `location_id` drop, and ✅ the policy rewrites verified under role impersonation
   (Test B, `supabase/tests/rls_permissions_scope.sql`, 24 assertions). Production is
   untouched until the merge.
5. ~~**Shadow-evaluate:** compute both answers, return the old one, log disagreements.
  Run until quiet.~~ ⚠️ **Vacuous on current data — do not rely on it. 2026-07-28.**
   The flat role and the `franchises` map are computed from the same rows and can differ
   only when a user holds **different roles on different franchises**. Live: **zero** users
   do, and zero hold mixed scope (full-franchise on one, location-scoped on another). Of 11
   users with franchise rows, 3 span multiple franchises and every one of them is uniformly
   `owner` — `fd082ac7` is `owner` on all seven of its. So the log stays quiet from the
   first request regardless of whether the map is correct, and "run until quiet" is
   satisfied by a dataset that cannot distinguish the two implementations. Worse than
   useless: it reads as evidence.

   Take one of:

   - **Skip to step 6** (recommended). The per-capability flip is independently revertible,
     which is the actual safety mechanism. `capabilities.test.ts` already pins the
     flat/map disagreement synthetically — that is the coverage step 5 was meant to supply,
     and it runs in CI rather than in production.
   - **Manufacture one mixed-role user first** — a test account `manager` at one franchise
     and `staff` at another. One row is the only way to exercise the map against real
     request paths, and it is worth doing once before the first flip either way.

6. **Flip per capability, most dangerous first** — `orders.refund`, `staff.manage`,
  `menu.edit` before `orders.view`. Each flip independently revertible.
   🟡 **Machinery built and the first capability flipped, 2026-07-28 (`32b94f27`).**

   The recorded blocker (no route passes both a capability and a `franchiseOf`) was real but
   was not the binding one. **The map never left the gateway.** `reducePermissions` builds
   `franchises`, `resolveAccess` returns it, and `signJWT` dropped it on the floor — the
   dashboard token carried `ztech_role`, `overrides`, `franchise_ids`, `location_ids` and
   nothing else. No backend check could have been per-franchise however `can()` was written,
   because the per-franchise data was not in the request. Worth noting how this was missed:
   §4 and §6 were both written against `reducePermissions`, which is correct and complete —
   nobody followed the value to the wire.

   What now exists:

   - `franchises` in the minted JWT, in `authContextSchema`, and in the gateway's decode.
     Keys are franchise ids, which JSON stringifies and JS coerces back on lookup; the
     round-trip is pinned in `gatewayAuth.test.ts` rather than assumed.
   - `can(ctx, capability, franchiseId?)`. Given a franchise **and** a flipped capability
     **and** a context carrying the map, the answer comes from `franchises[franchiseId]`.
     Any of those missing falls back to the flat role, so every existing call site — the
     five in §6 step 3, all page gates with no franchise to pass — is untouched by
     construction.
   - `MAP_AUTHORITATIVE`, the flip list. Currently `["orders.refund"]`. Reverting a flip is
     deleting a line; step 7 is the list reaching every capability.
   - `requireAccess` resolves `franchiseOf` once and hands it to the capability check, so a
     route that already names its franchise gets per-franchise answers with no new code.

   **A franchise absent from the map is denied, not deferred.** The map is the entire grant,
   so a missing entry is an absent grant. This is the one place the flip can *narrow* someone
   relative to the flat role, and it is deliberate.

   ⚠️ **`orders.refund` was enforced nowhere in production before this.** It appeared only in
   the `/dev/access/*` probe matrix and a unit test; `POST /refund` had no capability gate at
   all, so any caller who passed the location check could refund regardless of role —
   including dashboard `staff`, whose role has never included `orders.refund`. The flip lands
   there: `refund.ts` resolves the order's franchise and asks `can()` against it. **At merge,
   dashboard `staff` lose refund; `manager` and `owner` keep it; the POS is unaffected**
   because device tokens skip capability checks and carry no role.

   Verify against a real JWT with `GET /dev/access/matrix?franchiseId=` — it reports the flip
   list, the caller's role at that franchise, and the resulting capability set.

   ⚠️ **There is no second capability to flip *among the six traced*. 2026-07-29.** The trace
   §7 asked for came back empty: `orders.modify`, `catering.view`, `menu.edit`, `staff.manage`,
   `orders.view` and `portal.page.*` are enforced on **zero** production routes — every
   reference is the id lists in `capabilities.ts`, the `/dev/access` probe matrix, or a test.
   `orders.refund` was not the exception, it was the first one looked at. So for those six the
   remaining work is not "flip `staff.manage`", it is **build the enforcement site, then flip**
   — the flip is the cheap half. `MAP_AUTHORITATIVE` now has a CI guard that refuses an id with
   no call site (§7), so this cannot be got wrong silently again.

   ✅ **The seventh id was the one to flip, and it was already enforced. `catering.confirm`
   flipped 2026-07-29.** The trace covered six ids and missed that `catering.confirm` has
   guarded `POST /orders/:orderId/confirm` all along — §2 recorded it as the one production
   `requireAccess` route while §7 was concluding the capability layer enforced nothing. So the
   second flip needed no new enforcement site, only the franchise: the guard was middleware, so
   it ran before `fetchOrder` and had no franchise to pass. Converted to the `refund.ts` shape —
   `can(auth, "catering.confirm", await franchiseOfLocation(order.location_id))` in-handler,
   devices exempt — and the id added to `MAP_AUTHORITATIVE`.

   **No behaviour change at merge, unlike the first flip.** `staff` never held
   `catering.confirm` and the middleware already refused them, so the flip only changes *which
   role* answers, not the answer: on current data every multi-franchise user is uniformly
   `owner`. The narrowing case (a franchise absent from the map) is unreachable here because
   `reducePermissions` builds `franchises` and `locationIds` from the same rows — the tenant
   check refuses first. Tokens minted before the map crossed the wire fall back to the flat
   role by construction, so there is no flag day either.
7. **Remove the flat role**, drop `permissions_scoped`, delete the old columns (ZOR-382).
8. Convert the 25 `permissions`-joining policies to claim-based membership.

Never widen access as an intermediate step; the window between backfill and tighten is a
live escalation. ⚠️ Note that this rule is currently **self-satisfying and therefore
unproven**: with no mixed roles in the data, the map cannot widen anyone relative to the
flat role. The protection appears the moment the first genuinely per-franchise user
exists — which is the entire point of the work, so the rule starts mattering exactly when
the safety net that was supposed to verify it (step 5) has already been passed.

The first flip (step 6, `orders.refund`) obeys the rule in both directions and is worth
reading as the worked example: on current data every multi-franchise user is uniformly
`owner`, so the map returns exactly what the flat role did and nobody moves; and where it
*can* differ it only narrows, because a franchise missing from the map is denied. The one
genuine widening risk in this design is the opposite mistake — treating a missing entry as
"unknown, fall back to the flat role" — which is why `can()` does not do that.

---

## 7. Open items not yet actioned

- 🔍 Gateway and main_service disagree on public routes: main_service exposes
`/twilio/opt-out` publicly, the gateway does not, so Twilio's STOP webhook 401s.
- 🔍 `POST /auth/validate-stripe-key` is unauthenticated and registered before the rate
limiter — usable as a Stripe key oracle.
- ✅ ~~`locationUtils.ts:238` still infers ownership from `location_id IS NULL`~~ —
resolved 2026-07-27 by step 4: the inference lived in `grantUserPermissionToLocation`,
which was deleted (zero callers). No owner-inference code remains in `locationUtils.ts`.
- 🔍 `GET /customers` uses `auth.franchiseIds[0]` / `locationIds[0]` — already wrong for
multi-franchise users.
- ⚠️ **Capability ids can be enforced nowhere and still look enforced.** `orders.refund`
existed in `CAPABILITIES`, in `ROLE_CAPABILITIES` (manager and owner hold it, staff does
not), in the `/dev/access/*` probe matrix and in a unit test — and guarded no production
route, so the refund endpoint accepted any caller who passed the location check. The probe
matrix is what made this invisible: it answers "does this role hold this capability", which
was always correct, and never "does anything ask". Fixed for `orders.refund` 2026-07-28
(`32b94f27`). ✅ **The other six traced 2026-07-29, and all six are unenforced** —
`orders.modify`, `catering.view`, `menu.edit`, `staff.manage`, `orders.view` and
`portal.page.*` appear only in `capabilities.ts`'s id lists, the `/dev/access` probe matrix
and tests. Not one guards a production route. `orders.refund` was not an outlier; it was
simply the first id anyone followed to the wire. That reframes §6 step 6 for those six: the
remaining work is building enforcement sites, not flipping ids onto a list.

  ⚠️ **The trace itself was one id short, and the correction matters.** It concluded "the
capability layer currently enforces exactly one thing" — **it enforced two.**
`catering.confirm` guarded `POST /orders/:orderId/confirm` from before any of this work, and
§2 of this document recorded that route in the same breath. Seven ids were in play and six
were traced; the untraced one was the only other live guard. The lesson is not the miss but
where it came from: the trace enumerated the ids §6 named as flip candidates rather than
enumerating `requireAccess`'s call sites, so the one id already wired was outside its frame.
**Trace from the enforcement sites to the ids, not from the ids to the sites** — there are far
fewer of the former, and they are the thing that is load-bearing. `catering.confirm` is
flipped as of 2026-07-29 (§6 step 6).
- ✅ ~~A capability holding no enforcement site is undetectable in CI today.~~ **Closed
2026-07-29.** `capabilities.test.ts` greps the repo for every id in `MAP_AUTHORITATIVE` and
fails if it appears nowhere outside the id lists, the probe matrix and the tests. Verified
in both directions: green today, and red when `menu.edit` is temporarily flipped. A `grep`
rather than an AST walk, so a mention in a comment or a string would satisfy it — it catches
"nothing references this at all", which is the failure that actually happened. The
`orders.refund` control assertion pins `refund.ts` by path, so the grep going silently
broken fails too.
- ✅ No table has `FORCE ROW LEVEL SECURITY` (99 with RLS where the owner bypasses).
Low priority: `anon`/`authenticated` are not owners, and `service_role` bypasses regardless.
- ✅ **`anon` holds `TRUNCATE` on all 99 RLS-enabled tables**, and RLS does not apply to
`TRUNCATE` — it is a table-privilege check only. So the verb that empties `orders`,
`customers`, `charges` and `permissions` has never been covered by the mechanism the
whole model rests on. C2's revoke closed its 10 tables completely; these 99 did not need
revoking for `SELECT`/`INSERT`/`UPDATE`/`DELETE` because RLS handles those, which is
exactly why the gap went unnoticed. `TRIGGER` and `REFERENCES` are granted just as widely
and are equally uncheckable by RLS. **Not currently exploitable**: `anon` is `NOLOGIN` and
PostgREST exposes no TRUNCATE verb, so reaching it needs an SQL-execution vector. Found
2026-07-27 while checking grants for step 4.

  **Written 2026-07-28 as `20260729000100_revoke_ddl_grants.sql`, and it is three
  statements, not one.** ✅ The revoke alone wears off: Supabase's bootstrap
  `alter default privileges for role postgres in schema public grant all on tables to
  anon, authenticated` (dump line 16427, live `pg_default_acl` = `anon=arwdDxt/postgres`)
  re-grants `TRUNCATE`/`TRIGGER`/`REFERENCES` on every table created afterwards, so the
  default privilege has to change too. Live spread when written: anon on 100 tables,
  authenticated on 110 — the 10-table gap is exactly C2's revoke.

  ✅ **`anon` also holds `CREATE` on schema `public`**, from the pre-PG15
  `grant all on schema "public" to public` (dump line 13887) — `has_schema_privilege
  ('anon','public','CREATE')` returns true. That is what makes the `TRIGGER` grant more
  than a curiosity: CREATE-on-schema plus TRIGGER-on-every-table lets a role attach a
  function to a table it does not own, and the trigger then executes inside *other* roles'
  writes. Same "needs an SQL-execution vector" caveat; the migration's third statement
  revokes it. Found 2026-07-28.

  ✅ **Applied to the branch database 2026-07-28.** `anon` `TRUNCATE` went from 100 tables
  to **3**, and `has_schema_privilege('anon','public','CREATE')` is now false. The three
  survivors are `spatial_ref_sys`, `geometry_columns` and `geography_columns` — PostGIS
  owns them, so the revoke cannot reach them and the `alter default privileges` change does
  not cover them either. Not worth chasing: two are views over catalog data and the third
  is a reference table. Production still has all 100.

  Left out of that migration, same class and lower reach: `anon`'s `UPDATE` on public
  sequences (`rwU` — permits `setval`, i.e. forced PK collisions) and the `staging`
  schema's identical default privileges.
- ✅ ~~**`location_ids` has no foreign key**, so the reshape silently drops the
`on delete cascade` from `locations` that `location_id` carries today.~~ **Resolved
2026-07-28** by `20260729000200_prune_deleted_location_ids.sql`: an after-delete trigger on
`locations` reproduces the old cascade exactly — a row scoped to several locations loses
one element, a row scoped only to the deleted location is deleted. Deleting the row is the
non-obvious half: emptying the array would *widen* the grant, because `reducePermissions`
reads both `NULL` and `'{}'` as full franchise (`capabilities.ts:202`,
`locationUtils.ts:100`). The read-time-filter option was rejected — `resolveAccess` reads
`permissions` alone, so filtering unknown ids would add a `locations` query to every
dashboard page load. Not theoretical: `deleteLocation()` is reachable from
`configure-location` and `franchise-details/LocationModal`.
- ✅ ~~🆕 **`devices.location_id` is `NOT NULL` while its foreign key is
`on delete set null`**, so deleting a location that still has devices fails with `23502`
— `deleteLocation()` from the dashboard cannot succeed on any location with a device.~~
Found 2026-07-28 while testing the trigger above. **Resolved 2026-07-29** by
`20260729000500_devices_location_id_nullable.sql`. The column drops `NOT NULL` rather than the
FK becoming `cascade`, on two grounds: `set null` is what the FK already declares the intent to
be, and the readers already assume it — `routes/devices.ts:19` and dev_portal's devices page
both type it `number | null`, and the POS/KDS hooks all guard with `if (!device?.location_id)`.
Cascading would delete registration rows for physical hardware instead. An orphaned device
cannot then authenticate: `gateway/src/routes/auth.ts:36-51` resolves the location before
signing and 403s when it is missing, so it fails closed rather than minting a token with no
scope. Pinned by Test C.
- Move the `/dev/access/`* matrix from Bruno into CI, especially the raw-Supabase-token
401 check that pins `issuer: "zorgo-gateway"`.
- 🔍 `AgentAlertStore.ts:186,210` — wrong path and no auth header; see C4.
- 🆕 **A location-scoped manager cannot write `location_tables` even at their own
location.** The policy "location_tables: franchise managers write" requires
`location_ids is null`, i.e. full-franchise access; the pre-reshape policy required
`location_id is null` and behaved identically, so this is inherited, not introduced. Made
visible by Test B, which pins it as the current behaviour — if it is wrong, the fix is one
policy and the test asserts the change. Affects the one location-scoped account in
production (§8, the dry-run entry).
- ✅ ~~`franchise_marketing` policy "Users can manage their own marketing" is `for all` with
`permissions.franchise_id = permissions.franchise_id` — a column compared to itself, so
the tenant check is a no-op and any user holding any `permissions` row can read and write
every franchise's marketing.~~ Found in the step-1 dump. **Resolved 2026-07-29** by
`20260729000400_fix_franchise_marketing_policy.sql`, which compares against
`franchise_marketing.franchise_id`. Left `for all` to `public` rather than narrowing to
`authenticated`: with the comparison fixed, `anon` has no `auth.uid()` to match, so the
subquery returns nothing and the grant closes for `anon` too — asserted rather than assumed
(Test C). Confirmed against the branch database that the broken policy really did grant
cross-franchise read **and** write before the fix.

---

## 8. Session log

### 2026-07-26 — audit + `zorgo_site` middleware work

**Committed as `8a743210` "fix some build bugs in zt + condensed auth code".**

Shipped (independent of the findings): middleware rewrite in `zorgo_site` (238 → 83
lines), `resolveAccess()` in `packages/zorgo/universal/utils/access.ts` consolidating
three copies of the permissions read, dead dev-host code removed from middleware /
`RootShell` / auth callback, `/catering/confirm` public-exception fix, dropped-session-
cookie fix on redirects. The commit also removed two tracked build artifacts under
`apps/zorgo_site/.open-next/.build/`, which were already gitignored.

Prototyped and **reverted**: the Supabase custom access token hook. Research and the
per-franchise requirement both argue against putting role resolution in SQL.

### 2026-07-27 — C1, C3, C4 fixed; C2 written

**Files changed**


| File                                                  | Change                                                              |
| ----------------------------------------------------- | ------------------------------------------------------------------- |
| `gateway/src/index.ts`                                | removed the public `/metrics` forward (C1)                          |
| `main_service/src/server.ts`                          | `/metrics` moved below `createAuthMiddleware` (C1)                  |
| `main_service/src/routes/metrics.ts`                  | franchise-or-portal scope check (C1)                                |
| `main_service/src/middleware/auth.ts`                 | rejects a missing header; now delegates to `verifyGatewayAuth` (C3) |
| `agent_service/src/middleware/auth.ts`                | **new** — `gatewayAuth` express middleware (C4)                     |
| `agent_service/src/server.ts`                         | mounts `gatewayAuth` on `/alerts`; `GATEWAY_SECRET` boot check (C4) |
| `agent_service/src/routes/alerts.ts`                  | franchise checks on list / respond / dismiss (C4)                   |
| `packages/zorgo/backend/gatewayAuth.ts`               | **new** — shared HMAC verification, `timingSafeEqual`               |
| `packages/zorgo/backend/gatewayAuth.test.ts`          | **new** — 5 tests                                                   |
| `supabase/migrations/20260727_revoke_anon_grants.sql` | **new** (C2) — applied later the same day                           |
| `supabase/migrations/20260727_drop_diagnostics.sql`   | **new** (C2) — still deferred, see below                            |


**Verification run:** `agent_service` and `gateway` typecheck clean; `main_service` clean
apart from pre-existing errors in `routes/portal.ts` (untouched, present before this
work). 16 capability tests and 5 new `gatewayAuth` tests pass. The `zorgo_site` build was
**not** run — see below.

**One false alarm, recorded so it is not re-investigated:** the new `zorgo_site` middleware
protects a route iff `pageCapability()` names one, and `ztech.page.ingredients` is not a
capability — but `app/(dashboard)/ingredients/page.tsx` is a 5-line
`redirect("/ingredient-inventory")` stub, and `/ingredient-inventory` *is* gated. The old
middleware's explicit redirect was redundant with it. All 18 dashboard segments were
diffed against `PAGE_ROUTES`; `ingredients` is the only one without a capability and it
needs none.

All of the above is committed as `d54a9682` "tighten permission scope with use(), share
auth with agent", separate from `8a743210`'s 2026-07-26 work.

### 2026-07-27 (later) — revoke applied, express binding shipped

`**20260727_revoke_anon_grants.sql` applied** through the Supabase website. Seven tables
lose their `anon` grants; the `device_activation_requests` → `devices.auth_secret_hash`
escalation path in C2 is closed. C2's remaining exposure is the three `diagnostic_`*
tables.

`**20260727_drop_diagnostics.sql` deliberately not applied.** It cannot go in until
`catering-v2` merges to main — `main_service/src/routes/diagnostics.ts` is still what
production serves, and dropping the tables under it turns every request into a 500. The
route deletion and the migration are one unit of work, gated on the merge.

`**20260727_revoke_anon_diagnostics.sql` written to unblock C2 from that merge.** The
three `diagnostic_`* tables did not need to stay world-writable for weeks just because the
drop is gated. Verified before writing it: `diagnostics.ts` imports `supabase` from
`lib/clients`, which is `createBackendSupabase` — service role, so grants are irrelevant
to it — and a repo-wide grep for the three table names outside `main_service` returns
nothing. Revoking `anon` therefore breaks no caller and is independent of the merge.
**Apply this and C2 is closed;** the drop becomes cleanup.

**Sequence step 0b — express binding.** `requireCapabilityExpress` added to
`packages/zorgo/backend/gatewayAuth.ts` (11 lines, no new file, no express dependency —
structurally typed like `requireCapability` itself). Three tests added to the existing
suite; 8 pass. `packages/zorgo` and `agent_service` typecheck clean.

⚠️ (Superseded 2026-07-28: it has a call site now — agent_service's alert list, via
`requireAccessExpress`.) **It has no call site yet, and §5's claim that it would let agent_service drop
`inFranchise` was wrong** — see the correction in §5. Tenant ≠ capability, and nothing in
agent_service is capability-gated. The binding is real infrastructure for `franchiseOf`,
but on its own it removes zero duplication. The thirteenth hand-rolled tenant check C4
left behind is still there.

### 2026-07-27 (later still) — sequence step 1: RLS baseline checked in

`supabase/migrations/20260727_baseline_rls_policies.sql`, dumped from `pg_policies` and
`pg_class.relrowsecurity`: 99 `enable row level security` statements, then all 205
policies. Per-table policy counts were diffed against the live database and match exactly.
**It must never be applied** — every object already exists; it is the reviewable record,
and future policy changes are diffs against it.

Three things the dump made visible that the summary counts did not:

- **33 of the 99 RLS-enabled tables have zero policies** — deny-all for `anon` and
`authenticated`, reachable only through the service role. They are marked inline. That
includes `events`, `health`, `metrics`, `site_secrets`, `integration_connections` and the
`live_`* tables, i.e. the newer backend-only surface is already on the target model.
- `**device_health` carries a policy while RLS is off on the table**, so the policy is
inert. It is the one policy-bearing table absent from the enablement section — the same
table C2 flagged, and noted in the file header.
- `franchise_marketing`'s "Users can manage their own marketing" is a **no-op tenant
check**: `permissions.franchise_id = permissions.franchise_id` compares the column to
itself, so it reduces to "is any row yours", i.e. any user with any permissions row can
read and write every franchise's marketing. Not previously in the audit; add it to §7.

### 2026-07-27 (later still) — sequence steps 2 and 4

**Step 2 — dashboard token 8h → 15m.** One constant in `gateway/src/routes/auth.ts`.
Verified safe first: the token is only ever obtained through `AuthStore.getToken()`, which
re-mints at `exp − 60s` off the Supabase session, and `apiFetch` is the only consumer.
Nothing caches it elsewhere.

**Step 3 — skipped, see §6** for why. Short version: five call sites, all of which would
pass `null`.

**Step 4 — the table reshape.** Verified against the live database first, and the numbers
are much smaller than §4 estimated:

- 21 franchise rows, and **exactly one** (user, franchise) duplicate — `e404f7a6` at
franchise 15, locations 21 and 22, both `manager`. It collapses to one row with
`location_ids = {21,22}`. The backfill is one `UPDATE` and one `DELETE`, not 26 rows.
- Three franchise rows carry `role='admin'`, which is not a `FranchiseRole`.
`permissions_scoped` mapped it to `owner` at read time; the migration normalises it in
the data instead and adds a check constraint so it cannot drift back.
- One portal row carries `role=''`.

**The 26 device rows are removable, and that is what made the reshape clean.** They are a
third principal sharing a table shaped for the other two. Evidence: **nothing writes
them** — `device-auth.ts` and the gateway never reference `permissions`, pairing goes
through `devices` + `device_locations`; **20 of the 26 (user, location) pairs are
reproduced exactly** by `device_locations` ∪ `devices.location_id`, with zero orphans
among devices that still exist; the other 6 belong to four
`device-NNN@zorgotech.internal` auth users whose `devices` row is already gone (last
sign-in June 2026); and the only readers are `locationUtils.getLocationDataByUserId` —
reached solely from `zorgo_site/StoreMounter.tsx:35` with a *dashboard* user's id, since
POS/kiosk/KDS take the JWT branch — and `diagnostics.ts:99`, in the route that never went
live. 52 rows → 26.

**`permissions_scoped` is dropped.** Its entire job was faking the new shape out of the
old columns. Once the table has the shape, `resolveAccess` reads `permissions` directly
(the "Users can view their own permissions" policy already covers it) and the view, the
shim's `scope`/`scope_info` fiction, and the `admin`→`owner` mapping all delete together.

**`grantUserPermissionToLocation` (`locationUtils.ts:222-261`) deleted** — zero callers,
and it was both the §7 `location_id IS NULL` owner-inference bug *and* a writer of rows
with no `franchise_id`, which the new unique index would not have tolerated.

**Files changed**


| File                                                        | Change                                                              |
| ----------------------------------------------------------- | -------------------------------------------------------------------- |
| `gateway/src/routes/auth.ts`                                | dashboard token `8h` → `15m` (step 2)                               |
| `supabase/migrations/20260728_permissions_per_franchise.sql` | **new** — the reshape; **written, not applied** (renamed 07-28)      |
| `supabase/migrations/20260728_permissions_drop_location_id.sql` | **new** — merge-gated half; **written, not applied** (renamed 07-28) |
| `packages/zorgo/universal/capabilities.ts`                  | `PermissionRow` is the real row; `ResolvedAccess.franchises` map     |
| `packages/zorgo/universal/utils/access.ts`                  | reads `permissions` directly, not `permissions_scoped`               |
| `packages/zorgo/universal/utils/locationUtils.ts`           | `location_ids`; `grantUserPermissionToLocation` deleted              |
| `packages/zorgo/universal/capabilities.test.ts`             | new row shape + the flat/map disagreement pinned                     |


`ResolvedAccess` now carries `franchises: Record<number, {role, locationIds?, overrides?}>`
**alongside** the flat fields, and **the flat fields stay authoritative** — `can()` is
untouched. The two disagree exactly when a user holds different roles on different
franchises, which is the signal step 5 shadow-evaluates. A test pins that disagreement
rather than asserting the fixed behaviour, so step 6's flip has something to flip.

**Verification:** `packages/zorgo`, `zorgo_site` and `agent_service` typecheck clean. The
gateway's one error (`--jsx` not set, in `universal/store/index.ts`) and main_service's
`routes/portal.ts` errors were both confirmed pre-existing by stashing the change. 26
tests pass (18 capability + 8 gatewayAuth).

⚠️ **The migration has not been executed anywhere** — no staging database, and it was not
dry-run against production. Its SQL is unvalidated by anything but review. Apply it the
way C2's revoke was applied, and read it first.

**The `permissions.location_id` drop is merge-gated**, for the same reason C2's table drop
is: `diagnostics.ts:99` does `.select("location_id")` and PostgREST 500s on a dropped
column. `20260728_permissions_drop_location_id.sql` goes in with the diagnostics deletion,
alongside `20260727_drop_diagnostics.sql`. Until then the column stays, with no reader and
no writer.

**Open decisions, in priority order**

1. ✅ **Apply `20260727_revoke_anon_diagnostics.sql`.** Already run by the user. C2 closed.
1b. **Land `20260728230000_permissions_per_franchise.sql` on the branch database.** Blocks
   steps 5–7; nothing else in the sequence moves until the table has the new shape. It
   deletes 26 rows and drops a view. Renamed 2026-07-28 — see the session log for why the
   branch could not apply it.
1c. ✅ **The `anon` `TRUNCATE` grant** (§7) — `20260729000100_revoke_ddl_grants.sql`
   written 2026-07-28. Unrelated to the sequence; closes a hole RLS structurally cannot
   cover.
2. **After the `catering-v2` merge:** delete `main_service/src/routes/diagnostics.ts`
  (429 lines) + its `server.ts` registration, then apply the archived
   `20260727_drop_diagnostics.sql` **and** `20260729000000_permissions_drop_location_id.sql`.
   Both gated on the same route.
3. **Build `apps/zorgo_site`.** The 2026-07-26 middleware rewrite dropped
  `export const runtime = "experimental-edge"`; next runs middleware on edge by default
   so this is probably a no-op, but the app deploys via OpenNext/Cloudflare and this is
   the class of change that builds fine and breaks at deploy. `8a743210`'s title claims
   build fixes — confirm whether that covered it.
4. **Build the `franchiseOf` extension** (§5). No longer a question of waiting for step 3,
  since step 3 is skipped. It is a pure refactor of the **24 hand-rolled tenant checks
   across 13 files** (`orders.ts` alone has 6), it gives 0b's express binding its first
   call site, and it retires the debt C4 left behind. This is the largest remaining
   duplication in the authorization layer and the only outstanding item that deletes code.
5. **Shadow-evaluate (step 5), then flip (step 6).** Both need 1b applied first.

### 2026-07-28 — migrations move to a branch database

**Migrations are no longer applied by hand.** A Supabase preview branch
(`catering-v2-authorization-changes`, project `msjionunytubbkscmbhe`, tracking git
`catering-v2`) replays everything in `supabase/migrations/` on every push. Everything
below is therefore reversible, which changes the cost of applying anything: reset the
branch and it is gone. §3's remark that migrations are "a record of intent, not the
mechanism" no longer holds for this branch.

The folder was reshaped to suit that (`140f7739`): the 42 historical migrations moved to
`supabase/migrations_archive/`, which the runner never sees, and
`20260728220927_remote_schema.sql` — a 16.5k-line dump of production — became the single
baseline every branch database is built from. C2's two `anon` revokes were archived along
with everything else and so silently stopped being reproduced; `76d4e2b9` restored them as
statements appended to the dump. They must sit after the `create table`s, because the
bootstrap default privileges grant `anon` everything on each table as it is created.

**The branch had never applied anything but the baseline.** Status `MIGRATIONS_FAILED`,
`schema_migrations` holding one row. Three runs in `branch-action` logs:

- 22:42 — baseline fails on the dump's `\restrict` psql meta-command. Fixed by `c2ee488d`.
- 22:53 and 23:11 — baseline applies, then `20260728_permissions_drop_location_id.sql`
  fails `SQLSTATE 2BP01`, naming the `permissions_scoped` view and the
  `device_settings_staff` / `location_tables` policies as dependents.

**Cause was filename ordering, not SQL.** Neither new migration carried a 14-digit
version, so the runner ordered them lexically and `..._permissions_**d**rop_location_id`
sorted ahead of `..._permissions_**p**er_franchise` — the drop ran against the un-reshaped
table. Both files also parsed to the same version, `20260728`. Renamed:

- `20260728230000_permissions_per_franchise.sql`
- `20260729000000_permissions_drop_location_id.sql`

The reshape drops or rewrites exactly the three objects the failure named, so the drop
succeeds once it runs second. Verified that nothing else depends on the column: seven
further policies match both `permissions` and `location_id` in their expressions
(`employee_timeclock` ×3, `location_component_units` ×2, `location_ingredient_units` ×2,
`promotions`), but all reference their own table's column — Postgres's dependency list is
authoritative and named only the three.

The drop is left in `migrations/` deliberately. On a branch database nothing serves
`diagnostics.ts`, so applying it there is the cheapest available proof that the reshape
removed every dependency. **It must come back out before the merge** unless
`diagnostics.ts` is deleted first; the file header says so.

**New: `20260729000100_revoke_ddl_grants.sql`** — §7's `TRUNCATE` item, plus the
`CREATE`-on-`public` grant found while confirming where the privilege comes from. Three
statements; the `alter default privileges` one is what makes it durable. See §7.

**Still unapplied anywhere.** Nothing in this entry has run: the branch was still red when
it was written.

### 2026-07-28 (later) — the reshape dry-run, and what it exposed

`20260728230000_permissions_per_franchise.sql` was run against **production inside
`begin; … rollback;`**. That is the only way to exercise the data transform: the branch
database is `with_data: false`, and migrations run at branch creation, so there is no
moment at which a seeded pre-state could exist there. Production is the only place holding
the rows that make the transform non-trivial — the duplicate, the three `admin` rows, the
`role=''` portal row, the 26 device rows. The `alter table … add column` takes a brief
ACCESS EXCLUSIVE lock on `permissions`, which `resolveAccess` reads on every dashboard
page load; at 53 rows it is immaterial, but it is a write lock on a live table.

**It passes.** Post-transform, pre-rollback: 26 rows, 0 device, 0 roles outside
`(owner, manager, staff)`, 0 `(user, franchise)` duplicates, `e404f7a6` collapsed to
`location_ids = {21,22}`, all three `admin` rows normalised to `owner`, and the `role=''`
portal row nulled. §4's ⚠️ "the migration has not been executed anywhere / its SQL is
unvalidated by anything but review" is discharged for the data half. The DDL half — the
policy and function rewrites — is **not** yet tested; that needs role impersonation
against seeded rows and has not been done.

**One assertion was wrong, not the migration.** A check for `location_id is not null`
returned 1. The migration deliberately never clears the scalar — step 2 copies it into
`location_ids` and `20260729000000` drops the column later. The correct invariant is
containment, not absence:

```sql
select count(*) from public.permissions
 where location_id is not null
   and (location_ids is null or not (location_id = any(location_ids)));  -- 0
```

**The dataset is thinner than the design assumes.** Of 21 non-device franchise rows,
**two** are location-scoped, and both belong to the same user. So:

- `location_ids` — the column the entire reshape is built around — is exercised by **one
account** in production.
- C1's residual (a location-scoped manager omits `locationId` and pulls franchise-wide
revenue) is a live hole affecting exactly that one account. Verifiable by hand.
- Step 5 cannot work. Zero users hold mixed roles, zero hold mixed scope — see §6, where
the step is now struck through with the two alternatives.

**Two documented numbers were wrong** and are corrected in §4: 6 portal rows, not 5; and
"21 franchise rows" is the count *before* the collapse, 20 after. The table also grew by
one row mid-session (52 → 53), which is the argument for asserting invariants rather than
counts — a row-count assertion written in the morning is stale by the afternoon.

**New in §4:** `location_ids` cannot carry the `on delete cascade` that `location_id` has
today. No fix written; three options listed.

**Files changed**


| File                                                    | Change                                          |
| ------------------------------------------------------- | ------------------------------------------------- |
| `docs/authorization-audit.md`                           | this entry, §4 counts + FK loss, §6 step 5, §7  |
| `supabase/migrations/20260728230000_…per_franchise.sql` | renamed from `20260728_…` (ordering, see above) |
| `supabase/migrations/20260729000000_…location_id.sql`   | renamed; header rewritten for branch semantics  |
| `supabase/migrations/20260729000100_revoke_ddl_grants.sql` | **new** — §7's TRUNCATE/TRIGGER/REFERENCES + CREATE-on-public |


**Next, in order:** push the branch and confirm it goes green; run Test B (the policy
rewrites under `set local role authenticated`, which is the untested half); decide the
`location_ids` FK question; then step 6, skipping step 5.

### 2026-07-28 (evening) — branch green, Test B passes, the tenant guard lands

**The branch database applied everything.** Status `FUNCTIONS_DEPLOYED`,
`schema_migrations` holding all five migrations. Two corrections to the entry above: the
branch is **`catering-authorization-changes`, project `vbckgqsphaytqchptzmb`** — the ref
recorded earlier is not the live one — and "still unapplied anywhere" no longer holds.
Verified directly: `permissions` is `(id, user_id, franchise_id, role, portal_role,
overrides, location_ids)`, `permissions_scoped` is gone, 205 policies replayed, `anon`
`CREATE` on `public` is false, and `anon` `TRUNCATE` is down from 100 tables to **3** —
`spatial_ref_sys`, `geometry_columns`, `geography_columns`, all PostGIS-owned and outside
the revoke's reach. Production is unchanged on every count.

**Test B — `supabase/tests/rls_permissions_scope.sql`, 24 assertions, all pass.** The DDL
half of step 4 was the last unvalidated piece. The test seeds three principals (a
full-franchise owner, a location-scoped manager on the same franchise, a user on a second
franchise), impersonates each with `set local role authenticated` plus a forged `sub`
claim, and asserts what every affected policy grants *and* denies. It runs inside
`begin/rollback`, so it leaves nothing behind and is safe against any database with the
reshape applied.

The surface is larger than the two rewritten policies: `is_authenticated` and
`is_franchise_owner` are called by four more policies across `franchise_feature_config`,
`location_tables` and `permissions` itself. The test discriminates — the owner reads two
`device_settings` rows where the manager reads one, and out-of-scope updates report zero
rows — so a broken `location_ids` rewrite would fail it rather than pass vacuously.

**The `location_ids` cascade is written and tested** — see §7. The trigger deletes rows
whose last location disappears rather than emptying their array, because an empty array
reads as full-franchise access.

**`routes/diagnostics.ts` deleted (429 lines) and both merge gates dissolved.** The audit
had been carrying two post-merge chores — pull `20260729000000` back out of `migrations/`,
then delete the route and apply the table drop. Deleting the route *on this branch*
instead makes the code and both drop migrations one unit that merges together: nothing on
`main` is affected until the merge, and the branch database proves the drops apply
cleanly. `20260727_drop_diagnostics.sql` came out of the archive as `20260729000300`.

**And it failed on first execution — `2BP01`.** The file was written 2026-07-27 and had
never run anywhere. Its three `drop table`s were in alphabetical order, but
`diagnostic_orders` holds foreign keys into *both* of the others, so dropping
`diagnostic_commands` first is a dependency error. Reordered by dependency and verified in
a rollback transaction (`b4d84eea`); deliberately not `cascade`, which would drop
dependents the migration has not accounted for instead of failing and naming them. That is
now **twice** a migration's first execution on the branch database has caught something
review did not — the other was the filename-ordering failure earlier the same day. Nothing
here should be treated as validated until it has run there.

**`requireAccess`** — §5, `67095ce6`. `requireCapability` became
`requireAccess({ capability?, franchiseOf?, portal? })`; `requireCapabilityExpress` became
`requireAccessExpress`, whose `franchiseOf` receives express's request rather than the
adapter. Converted: `franchise-info` (4 routes, and the guard sits on the *path* so a new
route inherits it), `integrations` (5 copies of `assertFranchise`), and agent_service's
alert list. 31 tests pass, 5 of them new for the tenant half — including that a `null`
franchise is a 403 and that a portal role is refused unless the route opts in.

✅ Both resolved the same night — see the 2026-07-28 (night) entry. Two things this pass could not reach. The remaining checks all need the resource fetched
before the franchise is known (`orders` ×6, `refund`, `events`, `metrics`, `marketing`,
alerts respond/dismiss, and the three `assertLocationAccess` copies, which are
*location*-scoped and want a `locationOf` counterpart). And **step 6 is blocked on that
pass** — see §6: no route passes both halves yet, so there is nothing to flip.

**`apps/zorgo_site` builds**, both `next build` and `opennextjs-cloudflare build`
(worker emitted, middleware bundled). Open decision 3 from 2026-07-27 is discharged: the
dropped `experimental-edge` runtime export was a no-op.

**Files changed**

| File                                                          | Change                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------ |
| `supabase/tests/rls_permissions_scope.sql`                    | **new** — Test B, 24 assertions                              |
| `supabase/migrations/20260729000200_prune_deleted_location_ids.sql` | **new** — the cascade replacement                      |
| `supabase/migrations/20260729000300_drop_diagnostics.sql`     | out of the archive, renamed for ordering                     |
| `supabase/migrations/20260729000000_…location_id.sql`         | header: the merge gate is gone                               |
| `main_service/src/routes/diagnostics.ts`                      | **deleted** (429 lines), with its `server.ts` registration   |
| `packages/zorgo/universal/capabilities.ts`                    | `requireCapability` → `requireAccess`, tenant half added     |
| `packages/zorgo/backend/gatewayAuth.ts`                       | `requireCapabilityExpress` → `requireAccessExpress`          |
| `main_service/src/routes/franchise-info.ts`                   | `authorizedFranchiseId` → path-level guard                   |
| `main_service/src/integrations/routes.ts`                     | 5 × `assertFranchise` → `ownerOrRep(...)`                    |
| `agent_service/src/routes/alerts.ts`                          | list route converted; respond/dismiss still hand-rolled      |

**Next, in order:** the resource-lookup conversion pass; then step 6; then §7's
`franchise_marketing` self-comparison one-liner and the `devices.location_id` NOT NULL
mismatch, both of which are small and independent.


---

### 2026-07-28 (night) — the tenant check unifies, step 6 lands its first flip

Two tasks, both finished; the interesting part of each was a premise that did not survive.

**The `locationOf` guard was never built, because guards were the wrong shape.** §5 planned
a `locationOf` counterpart to `franchiseOf` for the ten remaining hand-rolled sites. Reading
them together showed what they actually share: **every one fetches its resource before it can
name a franchise.** Mounting middleware in front of them means fetching it twice — `refund`
would have paid for `fetchOrder`, the deepest nested select in the service, on every request
just to answer a question the handler was about to answer anyway.

So the extraction inverted. `requireAccess` was already computing a predicate internally;
that predicate is now `hasAccess(auth, { franchiseId?, locationId?, portal? })`, exported,
and the middleware is a wrapper over it. Guards where the request names the franchise,
predicate where it does not, one rule underneath. Thirteen hand-rolled sites → zero
(`4a287fd2`). Three identical `assertLocationAccess` copies → `canReachLocation` in
`main_service/lib/locations.ts`. Four `auth.type === "dashboard" && auth.portalRole != null`
globals → `portal: true`, the type half being dead since only dashboard tokens carry
`portalRole`.

⚠️ **That read found a production BOLA.** `refund.ts` checked the tenant inside two of its
three branches and not the third: `POST /refund` with a `chargeId` went straight to Stripe.
Any authenticated caller could refund any charge on any order in the system. It survived
because the check *looked* present — it appeared twice in the file, just not on every path.
Hoisting one check above all three branches closes it, and is the argument for the whole
exercise: a rule that appears N times is a rule with N places to be missing from.

**Step 6's recorded blocker was not the binding one.** §6 said the flip was blocked because
no route passed both a capability and a `franchiseOf`. True, and fixable. The real blocker
was one layer down: **the `franchises` map never left the gateway.** `reducePermissions`
builds it, `resolveAccess` returns it, and `signJWT` dropped it — the dashboard token
carried the flat `ztech_role` and nothing per-franchise. No backend check could have been
per-franchise however `can()` was written.

Worth recording *how* that was missed, since it is a repeatable error: §4 and §6 were both
written against `reducePermissions`, which is correct and complete. Nobody followed the
value to the wire. **A data model is not a contract until something serialises it.**

Shipped (`32b94f27`): `franchises` in the JWT, in `authContextSchema`, in the gateway decode,
with the string-key/number-lookup round-trip pinned by a test rather than assumed;
`can(ctx, capability, franchiseId?)`, falling back to the flat role whenever the franchise,
the flip, or the map is absent, so all five existing call sites are untouched by
construction; and `MAP_AUTHORITATIVE`, the flip list, currently one id.

⚠️ **And the same class of gap again, one level up: `orders.refund` was enforced nowhere.**
It was in `CAPABILITIES`, in `ROLE_CAPABILITIES`, in the `/dev/access` probe matrix, in a
unit test — and on no route. The probe matrix is precisely what hid it: it answers "does this
role hold this capability", which was always right, and never "does anything ask". So the
flip went onto a live path rather than a list: `refund.ts` resolves the order's franchise and
asks `can()` against it. **At merge, dashboard `staff` lose refund** — which they were never
supposed to have — **`manager`/`owner` keep it, and the POS is unaffected** (device tokens
skip capability checks). The other six probe ids have not been traced to enforcement sites;
that is now an open item in §7, and it should be checked *before* the next flip, because a
flip onto an unenforced id changes nothing while looking like progress.

**Files changed**

| File                                                | Change                                                     |
| --------------------------------------------------- | ---------------------------------------------------------- |
| `packages/zorgo/universal/capabilities.ts`          | `hasAccess` extracted; `can(…, franchiseId?)`; `MAP_AUTHORITATIVE`; `franchises` on the schema |
| `main_service/lib/locations.ts`                     | `franchiseOfLocation` (cached), `canReachLocation`         |
| `main_service/src/routes/refund.ts`                 | **BOLA closed**; `orders.refund` enforced per-franchise    |
| `gateway/src/routes/auth.ts`, `middleware/auth.ts`  | the map now crosses the wire                               |
| `main_service/src/routes/access-check.ts`           | `/matrix?franchiseId=`, flip list, `whoami` shows the map  |
| `orders`, `events`, `metrics`, `marketing`, `device-auth`, `_template`, `recommendations` ×3, `alerts` | hand-rolled checks → `hasAccess` / `canReachLocation` |
| `capabilities.test.ts`, `gatewayAuth.test.ts`       | 44 tests, up from 31                                       |

**Verification.** 136 unit tests pass (2 pre-existing failures in `targeting.test.ts`,
unrelated and unchanged from baseline). `tsc --noEmit` clean on main_service, agent_service,
gateway, `packages/zorgo` and zorgo_site — baselines re-measured on a stashed tree so the
four pre-existing `portal.ts` errors and the gateway JSX error are not mistaken for new ones.
Nothing in this entry touches the database, so the branch DB is unchanged and still green.

**Next, in order:** trace the six remaining probe capabilities to enforcement sites (§7)
before flipping `staff.manage` or `menu.edit`; then §7's `franchise_marketing`
self-comparison one-liner and the `devices.location_id` NOT NULL mismatch, both small and
independent.

---

### 2026-07-29 — the six traced, and the answer is none of them

**The trace came back empty.** Every one of `orders.modify`, `catering.view`, `menu.edit`,
`staff.manage`, `orders.view` and `portal.page.*` is referenced only by `capabilities.ts`'s
own id lists, `access-check.ts`'s probe matrix, and tests. Zero production routes. So
`orders.refund` was not a lapse against a working pattern — **there was no pattern**. The
capability layer has one enforcement site in the entire system, and it is one day old.

This is worth stating plainly because the audit has twice now assumed a layer was load-
bearing on the strength of its data model: §4/§6 were written against `reducePermissions`
without following the map to the wire, and §6 was written against `CAPABILITIES` without
following the ids to a route. Same error, different layer. **A capability list is not an
authorization system until something refuses a request because of it.**

It also changes what step 6 *is*. "Flip per capability, most dangerous first" reads as six
more flips of decreasing risk; in fact five of the six ids gate nothing, so flipping them
is a no-op and the risk ordering is meaningless. The work is building the enforcement site
— resolve the resource's franchise, call `can()` — and the flip is the last line of it.

**The CI guard is in** (`capabilities.test.ts`): every id on `MAP_AUTHORITATIVE` must appear
in at least one file that is not an id list, not the probe matrix and not a test. It is a
`grep` on purpose — an AST walk would be more precise about what counts as a call site, and
the failure it needs to catch is "nothing mentions this anywhere", which the cheap version
catches exactly. Proven in both directions: 36 tests green as it stands, and temporarily
adding `menu.edit` to the flip list turns it red. A control assertion pins `refund.ts` by
path so that a grep that stops matching fails loudly rather than passing everything.

| File | Change |
| ---- | ------ |
| `packages/zorgo/universal/capabilities.test.ts` | **new** — `MAP_AUTHORITATIVE` enforcement guard, 36 tests up from 34 |

**Next, in order:** pick the first capability worth actually enforcing — `staff.manage` over
the portal user-management writes is the obvious candidate, `menu.edit` the larger one — and
build the route-side check before touching the flip list. Then §7's `franchise_marketing`
self-comparison one-liner and the `devices.location_id` NOT NULL mismatch, both small and
independent of everything above.

---

### 2026-07-29 (later) — the second flip was already enforced, and the two independents close

**The previous entry's headline was wrong by one.** "The capability layer has one enforcement
site in the entire system, and it is one day old" — it had two. `catering.confirm` has guarded
`POST /orders/:orderId/confirm` since before this audit opened, and §2 of this document lists
that route as the single production `requireAccess` call site. The trace enumerated the six ids
§6 had named as flip candidates; the seventh was the only other one wired to a route, so it sat
outside the frame of the question. **Trace from the enforcement sites to the ids, not the
reverse** — there are two of the former and thirty-odd of the latter, and it is the sites that
are load-bearing. That is the third time this audit has taken a layer for load-bearing on the
strength of its data model (`reducePermissions` → the wire, `CAPABILITIES` → the routes, and now
the trace's own frame).

**Step 6's second flip therefore cost almost nothing** — the enforcement site existed, only the
franchise was missing. The guard was middleware, so it ran before `fetchOrder` and had no
franchise to pass; converting it to `refund.ts`'s in-handler shape supplies one:

```ts
const franchiseId = auth.type === "device" ? auth.franchiseIds?.[0] : await franchiseOfLocation(existingOrder.location_id);
if (auth.type !== "device" && !can(auth, "catering.confirm", franchiseId)) return c.json({ error: "Forbidden" }, 403);
```

The catering branch below it was already resolving the same franchise through
`getFranchiseForLocation` a few lines later, so hoisting the lookup removed a query rather than
adding one, and `getFranchiseForLocation`/`requireAccess` both dropped out of `orders.ts`'s
imports. `MAP_AUTHORITATIVE` is now `["orders.refund", "catering.confirm"]`, and the CI guard
picked the new id up with no edit — it iterates the list.

**Nothing changes at merge from this flip**, in contrast to the first: `staff` never held
`catering.confirm`, so the middleware already refused them. The flip changes which role answers,
not the answer, and on current data every multi-franchise user is uniformly `owner`. The
narrowing case is structurally unreachable here — `reducePermissions` builds `franchises` and
`locationIds` from the same rows, so a franchise missing from the map is a franchise the tenant
check has already refused.

**Worth recording about the shape.** With `orders.ts` converted, `requireAccess`'s *capability*
half has exactly one middleware call site left in the backend, and it is the `/dev/access` probe
matrix. Both real enforcement sites call `can()` in-handler for the same reason the tenant pass
found ten times over: **the franchise is knowable only from the resource.** That is now the
pattern to copy for the five unenforced ids — the guard-shaped API is for routes that name their
franchise in the request, which capability-gated routes generally do not.

**§7's two independents are written and tested.** Both were one statement each and both had a
pre-fix behaviour worth pinning before changing:

- `20260729000400_fix_franchise_marketing_policy.sql` — the self-comparison. Verified against the
  branch database that a user holding one `permissions` row on franchise A really could read
  **and update** franchise B's marketing row beforehand, so this was live, not theoretical.
- `20260729000500_devices_location_id_nullable.sql` — drops `NOT NULL` to match the FK's own
  `on delete set null`. Reproduced the `23502` first: deleting a location with a device fails
  before the change and succeeds after, leaving the device row with a null location.

**Test C — `supabase/tests/rls_franchise_marketing.sql`, 10 assertions, all pass.** Run against
the branch database inside `begin/rollback`; the branch is untouched (fixtures gone, both objects
still in their pre-fix state — the migrations apply when the branch replays them). Four of the
ten assert the **pre-fix** behaviour, which is the part worth keeping: a policy test that only
checks the fixed state passes just as happily against a policy that grants everything. It also
covers what `USING` alone would miss — a denied `UPDATE` reports zero rows rather than raising,
so an `INSERT` for another franchise is asserted separately to exercise `WITH CHECK`, and `anon`
is asserted to read nothing.

| File | Change |
| ---- | ------ |
| `main_service/src/routes/orders.ts` | confirm route: `requireAccess` middleware → in-handler `can()` with the order's franchise; franchise lookup hoisted and de-duplicated |
| `packages/zorgo/universal/capabilities.ts` | `catering.confirm` onto `MAP_AUTHORITATIVE` |
| `supabase/migrations/20260729000400_fix_franchise_marketing_policy.sql` | **new** — §7's self-comparison |
| `supabase/migrations/20260729000500_devices_location_id_nullable.sql` | **new** — §7's NOT NULL/FK mismatch |
| `supabase/tests/rls_franchise_marketing.sql` | **new** — Test C, 10 assertions |
| `docs/authorization-audit.md` | §2 `requireAccess` count, §6 step 6, §7 ×3, this entry |

**Verification.** 47 tests pass (37 capability + 10 gatewayAuth), up from 46. `tsc --noEmit`
clean on main_service apart from the four pre-existing `routes/portal.ts` errors. Test C green on
the branch database, with its pre-fix assertions confirming it discriminates.

**Next, in order:** the merge is now the highest-value action in this document — the `refund.ts`
BOLA is live in production and everything else here is branch-only. Then C5's unverified
list, which is where the remaining exposure is concentrated and which `hasAccess` /
`canReachLocation` now make one-liners: `connection-token.ts` (device-authenticated but no
membership check, so a franchise A device mints a Stripe Terminal token for any location),
`inventory.ts` (19 routes, no auth context at all), `get-monthly-report`, `menu/:franchiseId`,
`GET /devices`, `/sales/*` and `/portal/users`. That is ~25 unguarded routes against two
guarded capabilities, so it outranks the next flip. `staff.manage`'s enforcement site is
ZOR-386's invite/list/update/remove routes — build the guard into them rather than
retrofitting it.
