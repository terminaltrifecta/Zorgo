# Authentication

All auth flows go through the gateway (`apps/zorgo_backend/services/gateway/src/routes/auth.ts`) and produce JWTs signed with `SUPABASE_JWT_SECRET`. Because Supabase uses this same secret to verify tokens, any JWT issued by the gateway is accepted by Supabase as a valid authenticated session — enabling RLS without a separate Supabase login.

Every JWT carries:
- `role: "authenticated"` — tells Supabase to apply RLS policies
- `franchise_ids` / `location_ids` — what the identity is authorized to see
- `type` — `"site"` | `"device"` | `"dashboard"` — identifies the auth path
- `sub` — the identity (`site:<franchise_id>`, device UUID, or Supabase user ID)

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

## Devices — POS & kiosk

**Credential:** `androidId` + `deviceSecret` (provisioned at device registration)

**Flow:**
1. Device POSTs both to `/auth/device-token`
2. Gateway hashes the secret and checks the `devices` table — device must be active and hash must match
3. Issues two tokens:
   - **Access token** — `"device"` JWT (4h) with `device_id`, `franchise_ids`, `location_ids`, `platform`
   - **Refresh token** — JWT (30d), no permissions, just enough to re-identify the device
4. When the access token expires, device hits `/auth/refresh-device-token` with the refresh token to get a new pair silently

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
