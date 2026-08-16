# Authentication

All auth flows go through the gateway (`apps/zorgo_backend/services/gateway/src/routes/auth.ts`) and produce JWTs signed with `SUPABASE_JWT_SECRET`. Supabase PostgREST uses this same legacy HS256 secret to verify tokens, so any JWT the gateway issues is accepted as a valid authenticated session — enabling RLS without a separate Supabase login.

Every JWT carries:
- `role: "authenticated"` — tells Supabase to apply RLS policies
- `franchise_ids` / `location_ids` — what the identity is authorized to see
- `type` — `"site"` | `"device"` | `"dashboard"` — identifies the auth path
- `sub` — the identity (`site:<franchise_id>`, device UUID, or Supabase user ID)

All tokens are signed with HS256 using `SUPABASE_JWT_SECRET` (the project's legacy JWT secret, visible in Supabase dashboard → Settings → JWT Keys). Supabase has migrated GoTrue-issued user session tokens to ES256 asymmetric keys, but PostgREST continues to validate against the legacy HS256 secret — which is also what signs the `anon` and `service_role` API keys.

---

## Ordering sites (website)

**Credential:** `ZORGO_SITE_SECRET` (server-only env var, never exposed to the browser)

**Flow:**
1. Next.js root layout calls `fetchSiteToken()` server-side on every request
2. Gateway hashes the secret and looks it up in the `site_secrets` table
3. On match, issues a `"site"` JWT (4h) embedding the franchise's `franchise_ids` and `location_ids`
4. Token is passed as a prop into `ZorgoProvider` (server component) → `ZorgoProviderClient`
5. Client registers it via `registerTokenProvider`, so every `apiFetch` sends it as `Authorization: Bearer`

The secret never reaches the browser. The token does, but it's already scoped and short-lived.

---

## Devices — POS, KDS & kiosk

All device apps share a single `DeviceStore` (`packages/zorgo/universal/store/DeviceStore.ts`). Platform-specific details (how to get an `androidId`, which SecureStorage to use) are injected at `initialize(appSource, adapter)` time — the store itself has no native imports.

**Credential:** `androidId` + `deviceSecret` (provisioned at device registration, stored in platform SecureStorage via `DeviceAdapter.authStorage`)

**Token flow:**
1. `verifyDevice()` POSTs `{ androidId, deviceSecret }` to `POST /auth/device-token`
2. Gateway hashes the secret and checks the `devices` table — device must be active and hash must match
3. Returns `{ token, refreshToken, deviceId, locationId }`:
   - **`token`** — `"device"` JWT (4h) with `device_id`, `franchise_ids`, `location_ids`, `platform`
   - **`refreshToken`** — long-lived JWT (45d) used by `DeviceStore` to re-issue access tokens without re-verifying the device secret
4. `DeviceStore` calls `setDeviceToken(token)` and `supabase.realtime.setAuth(token)`, which injects the JWT directly into all Supabase PostgREST and Realtime requests via a custom fetch wrapper — no Supabase login needed

**Token resilience — two layers:**

| Layer | Mechanism | Behavior |
|---|---|---|
| 1 | 5-min `setInterval` | Proactively calls `verifyDevice()` before the 4h token nears expiry |
| 2 | `getToken()` lazy check | Inspects `exp` with a 60s buffer before returning; calls `verifyDevice()` if close |

**Device status values:**

| Status | Meaning |
|---|---|
| `loading` | Initializing — don't render app UI yet |
| `authenticated` | Valid token, Supabase session active |
| `activation_required` | No secret (first boot) or 403 (deactivated) — show activation screen |
| `connection_error` | Token expired + network down — auto-recovers when connectivity returns |
| `error` | Unexpected init failure — catch-all |

**Edge cases:**

- **Device off for a month:** On boot, `verifyDevice()` always calls the server fresh with the vault secret — the token in memory is gone but the secret persists in SecureStorage. Normal 4h JWT is issued and everything recovers.
- **Network out for 10 hours:** If the token is still valid when the outage starts, Layer 1 (5-min interval) will fail silently and the device stays `authenticated` (Layer 2 lazy check also passes). When the token expires (~4h), the next `verifyDevice()` call fails with a network error and status becomes `connection_error`. It auto-retries on the next interval and recovers when connectivity returns.
- **Device deactivated:** Gateway returns 403 → immediately becomes `activation_required`. The device must be re-registered.

**Activation flow:**
1. `activate(forceNew?)` generates a new secret, hashes it, POSTs to `/device-auth/activate/request`, gets back an activation code
2. The store polls `getActivationStatus` every 3s internally (no external hooks needed)
3. On approval, `promotePendingDeviceSecret()` promotes pending → active, then `verifyDevice()` completes auth

**Platform adapters:**

| App | `getAndroidId` | `getDeviceName` | `authStorage` |
|---|---|---|---|
| POS | `DeviceInfo.getAndroidId()` | `DeviceInfo.getModel()` | Expo SecureStore via `@zorgo/native/utils/deviceAuth` |
| KDS | `getOrCreateAndroidId()` (UUID persisted to Tauri store) | `'Tauri Kitchen Display'` | Tauri plugin-store via `apps/zorgo_kds/lib/deviceAuth` |
| Kiosk | `DeviceInfo.getAndroidId()` | `DeviceInfo.getModel()` | Expo SecureStore via `@zorgo/native/utils/deviceAuth` |

---

## Dashboard

**Credential:** Supabase session (Google OAuth)

**Flow:**
1. User signs in via Google OAuth through Supabase (`AuthStore.signInWithGoogle`)
2. On success, the dashboard POSTs the Supabase access token to `/auth/dashboard-token`
3. Gateway verifies it with `supabase.auth.getUser()`, then reads `permissions` via `resolveAccess()`
4. Permissions can be franchise-wide (no `location_ids`, expanded to all locations) or location-scoped
5. Issues a `"dashboard"` JWT (15m) with the resolved `franchise_ids`, `location_ids`, `portal_role`, and a `franchises` map carrying one role (plus overrides) per franchise
6. From here the dashboard uses the Zorgo JWT, not the Supabase one

**Re-authentication:** `AuthStore.getToken()` is called before every API request. It checks the JWT's `exp` claim — if valid (>60s remaining), returns it immediately. If expired, it fetches a fresh Supabase session via `supabase.auth.getSession()` and exchanges it for a new dashboard JWT automatically. Supabase silently refreshes its own session in the background, so users stay logged in indefinitely unless they explicitly sign out.

---

## Roles & capabilities

A **capability** is a stable id for one ability (`orders.refund`, `menu.edit`). A **role** is a named bundle of them, defined in code at `packages/zorgo/universal/capabilities.ts` — not in the database. Permission rows store only a role plus optional per-user overrides; the effective set is computed at read time, so redefining a role updates everyone at once.

Two independent scopes, unioned by `authorize()`:

| Scope | Roles | Who |
|---|---|---|
| `franchise` | `owner`, `manager`, `staff` | restaurant staff using ZTech |
| `portal` | `admin`, `rep` | Zorgo internal, dev portal |

`admin` is a wildcard (`"*"`) — it holds every capability in `CAPABILITIES`, including ones added later. A wildcard is expanded before overrides are applied, so `revoke` still bites. `owner` holds every *action* capability the same way, but its pages are capped at the four in `FRANCHISE_PAGES`: the rest of ztech is a Zorgo-side surface, so no franchise role reaches it however senior.

**Resolution order:** role defaults → apply `grant` → apply `revoke`. Revoke wins over grant. No role at all ⇒ empty set, so a freshly signed-up user with no permission rows can do nothing.

Overrides live in `permissions.overrides` (jsonb) and apply to the **franchise scope only** — you cannot grant a portal capability to a franchise user.

### The `permissions` table

One row per (user, franchise), enforced by a unique index. A portal row carries `portal_role` and no franchise; a franchise row carries `role`, a `franchise_id`, and `location_ids` — where null means every location in the franchise. Per-user exceptions live in `overrides` (jsonb).

`resolveAccess()` reads the table directly. The `permissions_scoped` view that used to fake this shape out of the old `location_id`/`role` columns was dropped in `20260728230000_permissions_per_franchise.sql`.

Two RLS notes that came out of the reshape:
- `is_franchise_owner()` originally inferred ownership from `location_id IS NULL`. In the new model that marks *full-franchise access*, which managers also get — so a manager passed the owner check and could `UPDATE` their own row to `role = 'owner'`. It now checks `role in ('owner','admin')` too.
- The franchise policy's `WITH CHECK` now requires `portal_role is null`, so a franchise owner cannot insert themselves a row granting Zorgo-internal portal access.

### Capabilities by role

| Capability | owner | manager | staff |
|---|:--:|:--:|:--:|
| `orders.view` | ✅ | ✅ | ✅ |
| `orders.modify` | ✅ | ✅ | ❌ |
| `orders.refund` | ✅ | ✅ | ❌ |
| `catering.view` | ✅ | ✅ | ✅ |
| `catering.confirm` | ✅ | ✅ | ❌ |
| `menu.edit` | ✅ | ❌ | ❌ |
| `promotions.edit` | ✅ | ❌ | ❌ |
| `staff.manage` | ✅ | ❌ | ❌ |
| `notifications.manage_self` | ✅ | ✅ | ✅ |

### Page capabilities (`ztech.page.*`)

There is exactly one page capability per navigable dashboard page, and its id is always `ztech.page.<first route segment>` (`/menu` → `ztech.page.menu`, `/catering/settings` → `ztech.page.catering`). So gating a route needs no lookup table — `pageCapability(pathname)` in `zorgo_site/utils/access.ts` derives the id from the path, and adding a page to `CAPABILITIES` is the whole wiring. `PAGE_ROUTES` is the ordered list of all of them; `firstAllowedPage(access)` returns the first one a user holds (their landing page, and the redirect target when they hit a page they lack).

| Page | owner | manager | staff |
|---|:--:|:--:|:--:|
| `/performance` `/orders` | ✅ | ✅ | ✅ |
| `/franchises` `/locations` | ✅ | ✅ | ✅ |
| everything else under `ztech.page.*` | ❌ | ❌ | ❌ |

Franchise roles do not differ by page at all — `/performance` and `/orders` are the whole ztech surface for them, and `/franchises` / `/locations` are only the selectors that reach those two. Every other page is Zorgo-side (`admin`). The roles differ by *action*: staff can see orders and catering but cannot move money (`refund`), change an order (`modify`), or accept a catering booking (`confirm`).

Because the selectors carry no content of their own, ztech skips one when it has nothing to select — a user with a single franchise never sees `/franchises`, a single location never sees `/locations`, and both are entered and forwarded through automatically. The sidebar hides the corresponding tab and the back button skips the level, so a skipped screen is never reachable by any route.

### Enforcement

One predicate answers every version of the question, on every surface:

```ts
authorize(auth, { locationId })                        // tenant only
authorize(auth, { portal: true })                      // Zorgo staff gate
authorize(auth, { capability: "orders.refund", franchiseId, locationId })
authorize(access, { capability: "ztech.page.orders" }) // page, any franchise
```

It lives in `packages/zorgo/universal/capabilities.ts` and runs in this order: no context ⇒ deny · `admin` ⇒ allow · a page id ⇒ union over every franchise held · the tenant half (`portal`, `locationId`, `franchiseId`, OR'd) · device tokens skip the capability half · the caller's role **at that franchise**, with overrides applied.

An action must name the franchise it happens at, and that franchise must come from the *resource* — never from client input (OWASP API1:2023 BOLA). `null` denies, so an unresolvable resource fails closed. The overloads enforce this: an action id without a franchise, or a page id with one, is a compile error.

Two thin wrappers, and nothing else:
- `requireAccess` / `requireAccessExpress` (`@zorgo/backend/gatewayAuth`) — route guards for hono and express. They resolve `franchiseOf(c)` and turn a false into a 403.
- `authorizeLocation(auth, locationId)` (`main_service/lib/locations.ts`) — for a caller who named only a location. A franchise-scoped token reaches every location under it without listing them, so a `locationIds` miss falls back to the location's franchise.

Routes that must fetch their resource before they can name a franchise (`refund`, `orders/:id/confirm`) call `authorize` in-handler rather than as a guard, so the resource is fetched once.

The page-gating pieces in `zorgo_site`:
- `middleware.ts` resolves `Access` from the session token and redirects anyone off a page whose `pageCapability` they lack (to `firstAllowedPage`, so it can't loop). A route is protected iff `pageCapability` names one, so the protected list can't drift from the capabilities — and non-gated paths return before a Supabase client is even constructed.
- `AuthStore` keeps that same `Access` on the client under `access`; `Sidebar` reads it and hides tabs whose capability the user lacks, dropping stranded separators.

UI hiding is not security — every mutation needs the server-side check. Page gating is UX only: it keeps a user off a screen that would be empty for them, but the endpoints the screen calls carry the real lock.

`resolveAccess()` in `capabilities.ts` is the one read of `permissions` — middleware, `AuthStore` and the gateway's `/auth/dashboard-token` all come through it.

**Device tokens bypass capability checks.** They carry no role (they predate the system) and are already scoped by `locationIds`, so `authorize` lets `type: "device"` through the capability half — but not the tenant half. Without this, guarding any endpoint the POS or kiosk calls would 403 every device in the field.

---

## Testing access control

Dev-only probe routes at `/dev/access/*` (`main_service/src/routes/access-check.ts`). They touch no business logic, so they are safe to hammer.

`/dev` is behind `devMiddleware` — **403 unless `NODE_ENV=development`**. Run the gateway and main_service locally against the real Supabase project; the JWTs are real either way.

| Subroute | What it answers |
|---|---|
| `GET /dev/access/whoami` | what the JWT resolved to — type, portal role, the `franchises` map |
| `GET /dev/access/matrix?franchiseId=` | every capability this caller holds: `heldActions` answered at that franchise, `heldPages` unioned over all of them |

### Expected `heldActions` by role

Asked at a franchise the user holds a role at. A franchise they hold nothing at returns `[]` — the tenant half refuses before the role is consulted, which is the whole point of the per-franchise model.

| Capability | owner | manager | staff | no rows |
|---|:--:|:--:|:--:|:--:|
| `orders.view` | ✅ | ✅ | ✅ | ❌ |
| `orders.refund` `orders.modify` `catering.confirm` | ✅ | ✅ | ❌ | ❌ |
| `catering.view` `notifications.manage_self` | ✅ | ✅ | ✅ | ❌ |
| `menu.edit` `promotions.edit` `staff.manage` | ✅ | ❌ | ❌ | ❌ |

The same user holding `owner` at one franchise and `staff` at another must get two different answers from the same token. Point `franchise_id` at each in turn — if the answers match, the map is not being consulted.

**401 vs 403 is the distinction to watch.** 401 means the gateway rejected the token — no token, expired, wrong issuer. 403 means the token was valid and the identity simply lacks the capability. A user with no permission rows authenticates fine and gets 403s, never 401s. If you see 401 where you expected 403, the problem is the token, not the role.

### Bruno collection

`bruno_requests/Access Control/` signs in, mints a dashboard token, and reads the matrix. The four environments (`access-owner`, `access-manager`, `access-staff`, `access-noperm`) differ only in `test_user_email` and `franchise_id`, so switching environment and clicking **Run folder** re-runs the whole thing as a different role — no duplicated requests. Read the result off `11 Matrix`'s `heldActions` rather than off per-capability status codes.

Two requests are environment-independent safety checks:
- **12 No Auth Header** — expects 401 everywhere.
- **13 Raw Supabase Token** — replays the Supabase user token at the gateway; expects 401. Both token types are signed with `SUPABASE_JWT_SECRET`, so the only thing rejecting it is the `issuer: "zorgo-gateway"` pin. If this returns 200, any logged-in user can mint their own claims.

`bruno_requests/environments/` is gitignored, so you have to create the four env files yourself. Copy this per role, changing `test_user_email` and `franchise_id`:

```
vars {
  base_url: http://localhost:3000
  franchise_id: 11
  location_id: 15
  test_user_email: access-owner@zorgotech.com
  dashboard_token:
  supabase_access_token:
}
vars:secret [
  test_user_password,
  supabase_service_key
]
```

`base_url` is the **gateway** (3000), not main_service (4000) — the probes need the gateway to mint the dashboard token and sign the auth context. Both services must be running with `NODE_ENV=development` or `/dev/*` 403s before the guard is ever reached.

From the CLI, `bru run "Access Control" --env access-owner` with the two secrets passed as `--env-var`.

### Test user setup

Create four users in Supabase Auth (same password, stored as the `test_user_password` Bruno secret), then:

```sql
insert into permissions (user_id, franchise_id, location_ids, role) values
  ('<owner-uuid>',   11, null, 'owner'),
  ('<manager-uuid>', 11, null, 'manager'),
  ('<staff-uuid>',   11, null, 'staff');
-- access-noperm@zorgotech.com deliberately gets no row
```

One user, two franchises is the case worth seeding — it is the only way to see the
per-franchise map do anything:

```sql
insert into permissions (user_id, franchise_id, location_ids, role) values
  ('<mixed-uuid>', 11, null, 'owner'),
  ('<mixed-uuid>', 12, null, 'staff');
```

To test overrides, set them on the row and re-run from request 01:

```sql
update permissions set overrides = '{"grant":["menu.edit"]}' where user_id = '<manager-uuid>';
update permissions set overrides = '{"revoke":["orders.refund"]}' where user_id = '<owner-uuid>';
```

The second is the important one — it proves `revoke` still applies to a wildcard role.

**Dashboard tokens last 15m.** After changing a role or override you must re-run `01 Sign In` and `02 Get Dashboard Token`. The browser session caches its own copy independently (`AuthStore.getToken()` refreshes only at `exp - 60s`), so zorgo_site and Bruno will disagree until you sign out and back in. Trust Bruno.

---

## How gateway JWTs work with Supabase RLS

Supabase trusts any JWT signed with `SUPABASE_JWT_SECRET` that contains `role: "authenticated"` — it doesn't care whether Supabase itself issued it. The gateway signs all three token types with that same secret, so POS devices, ordering sites, and dashboard users all get native Supabase access without a Supabase login. RLS policies apply to all of them equally, keyed off `sub` or any other claim in the token.

Note: Supabase has migrated GoTrue user session tokens to ES256 asymmetric signing, but PostgREST's verification still uses the legacy HS256 secret (the same one that signs the `anon` and `service_role` API keys). This is confirmed by the Supabase dashboard under Settings → JWT Keys → "Legacy JWT Secret".
