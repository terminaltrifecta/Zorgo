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
3. Gateway verifies it with `supabase.auth.getUser()`, then looks up the `permissions` table
4. Permissions can be franchise-wide (`location_id = null`, expanded to all locations) or location-scoped
5. Issues a `"dashboard"` JWT (8h) with the resolved `franchise_ids` and `location_ids`
6. From here the dashboard uses the Zorgo JWT, not the Supabase one

**Re-authentication:** `AuthStore.getToken()` is called before every API request. It checks the JWT's `exp` claim — if valid (>60s remaining), returns it immediately. If expired, it fetches a fresh Supabase session via `supabase.auth.getSession()` and exchanges it for a new dashboard JWT automatically. Supabase silently refreshes its own session in the background, so users stay logged in indefinitely unless they explicitly sign out.

---

## How gateway JWTs work with Supabase RLS

Supabase trusts any JWT signed with `SUPABASE_JWT_SECRET` that contains `role: "authenticated"` — it doesn't care whether Supabase itself issued it. The gateway signs all three token types with that same secret, so POS devices, ordering sites, and dashboard users all get native Supabase access without a Supabase login. RLS policies apply to all of them equally, keyed off `sub` or any other claim in the token.

Note: Supabase has migrated GoTrue user session tokens to ES256 asymmetric signing, but PostgREST's verification still uses the legacy HS256 secret (the same one that signs the `anon` and `service_role` API keys). This is confirmed by the Supabase dashboard under Settings → JWT Keys → "Legacy JWT Secret".
