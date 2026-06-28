# Backend Architecture

## Why a gateway?

Before the gateway, every service (main_service, agent_service) verified JWTs and hit Supabase on every request. Auth logic was duplicated, untested in isolation, and added ~244 lines to main_service alone.

The gateway is the only public entry point for all backend traffic. It:
1. Verifies JWTs (site, device, employee)
2. Applies per-JWT rate limiting
3. HMAC-signs a compact auth context header
4. Forwards to the right upstream service

Downstream services are private-network only — they trust only the signed header from the gateway. No Supabase calls on every request, no JWT parsing.

## Request flow

```
Client (kiosk / site / POS)
  │
  ▼ Bearer JWT
gateway (Hono) — apps/zorgo_backend/services/gateway/
  │  verify JWT → rate limit → HMAC-sign auth context
  ▼ x-zorgo-auth-context (base64 JSON) + x-zorgo-auth-sig (HMAC)
main_service (Hono) — apps/zorgo_backend/services/main_service/
  │  verify HMAC sig → c.get('auth') is the typed AuthContext
  ▼ Supabase / Stripe / etc.
```

## Auth context

The gateway signs a JSON payload with `GATEWAY_SECRET`. main_service verifies the HMAC and sets `c.set('auth', ...)`. Every route accesses it as:

```ts
const auth = c.get('auth'); // AuthContext | undefined
```

`AuthContext` shape (from `packages/zorgo/universal/interfaces.ts`):
```ts
{
  type: "jwt" | "api_key" | "site" | "device";
  userId?: string;          // present for employee JWTs
  franchiseIds: number[];
  locationIds: number[];
  deviceId?: number;        // present for device JWTs
  platform?: string;        // present for device JWTs
}
```

## Token types

| Type | Issued by | Expiry | Used by |
|------|-----------|--------|---------|
| `site` | gateway `/auth/site-token` | 4h | Ordering websites (SSR) |
| `device` | gateway `/auth/device-token` | 8h + 30d refresh | Kiosk / POS |
| `jwt` | Supabase (Google OAuth) | varies | Employees (dashboard, POS) |

Device tokens rotate automatically — `SessionStore.getAuthHeaders()` decodes the access token's `exp` field and calls `refreshDeviceToken()` 60s before expiry. Kiosks never lose auth at the 8h boundary.

## The 4 established patterns

Every route in main_service follows these. Adding a new route? Copy `src/routes/_template.ts`.

### 1. Env validation at boot

`server.ts` parses `process.env` with Zod at startup. If a required var is missing, the service crashes immediately with a clear error instead of failing mid-request. The parsed `env` object is exported for routes to import instead of reading `process.env` directly.

### 2. Pino logging

`server.ts` exports a `log` instance. All routes import it:

```ts
import { log } from "../server";

log.info({ orderId, locationId }, "Creating order");
log.error({ err, orderId }, "Stripe charge failed");
```

Structured JSON in production, pretty-printed in development. Searchable in Railway logs. No `console.log` anywhere.

### 3. Per-route zValidator

Input validation runs before the handler. Bad input returns 400 automatically and never reaches your code:

```ts
const QuerySchema = z.object({ locationId: z.coerce.number().int().positive() });

app.get("/", zValidator("query", QuerySchema), async (c) => {
  const { locationId } = c.req.valid("query"); // typed, parsed, safe
});
```

Schemas live at the top of the route file, visible at a glance.

### 4. `{ data }` / `{ error }` response shape

New routes return `{ data: result }` on success and `{ error: "..." }` on failure. This makes client-side handling predictable.

```ts
return c.json({ data: results });          // success
return c.json({ error: "Not found" }, 404); // failure
```

> **Note:** Existing routes keep their current response shapes to avoid breaking production clients. The `{ data }` convention applies to new routes going forward.

## Adding a new route

1. Copy `src/routes/_template.ts` to `src/routes/your-route.ts`
2. Define Zod schemas at the top
3. Write handlers using `zValidator`, `c.get('auth')`, `c.json()`
4. Register in `server.ts`:
   ```ts
   import yourRoute from "./routes/your-route";
   app.route("/your-route", yourRoute);
   ```

## Service layout

```
apps/zorgo_backend/services/
├── gateway/          — public entry point, JWT auth, rate limiting
├── main_service/     — primary API (Hono)
├── agent_service/    — async intelligence / background jobs
├── background_workers/ — pg-boss workers
└── ml_api/           — Python/FastAPI ML service
```

`agent_service` follows the same HMAC trust model. It will be migrated to Hono the next time it's touched — the gateway auth is already in place.
