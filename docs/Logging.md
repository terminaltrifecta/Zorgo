# The Zorgo Logging System

Our systems are always going to have bugs. We need to be the first to know if they exist, what's happening, and how to solve them. This document describes the current logging and health architecture, which powers the `zorgo_dev_portal`.

## Overview

Two orthogonal data streams feed the portal:

- **Events** — discrete facts emitted by devices and services (`events` table). Replaces the deprecated `interactions` table.
- **Health** — a one-to-one snapshot of each device's current status (`health` table). Transitions emit events automatically on the backend.

The Portal presents a hierarchical view starting from a fleet overview, with a global filter system (franchise, location, time) that persists across all views.

---



## Events



### `createLog` (device/web)

Every device-facing app creates a module-level logger singleton:

```ts
// e.g. apps/zorgo_pos/lib/log.ts
export const log = createLog({
  source: "pos",
  dev: __DEV__,
  getContext: () => ({
    session_id:   SessionStore.getState().sessionId,
    location_id:  LocationStore.getState().selectedLocation?.location_id ?? null,
    franchise_id: LocationStore.getState().franchiseId ?? null,
  }),
});
```

Options:

- `source` — identifies which app sent the event; validated server-side against the auth token
- `getContext` — called at emit time; injects session/location/franchise/anonymous IDs into every event
- `dev` — when `true`, `console.log`s instead of POSTing (keeps dev noise out of prod)

When `dev` is false, each `log.info/warn/error(descriptor, payload)` call validates the payload against the event's Zod schema, then POSTs to `POST /events`.

### Wiring a new app

Every app follows the same three steps. **The logger only activates when its file is
imported at boot.** There is no framework auto-loading — the import must be explicit
(a `createLog` module that nothing imports is a silent no-op).

**1. Create the log file** at `lib/log.ts` (outside any framework routes directory):

```ts
// e.g. apps/zorgo_pos/lib/log.ts
export const log = createLog({
  source: "pos", // must be a value in SourceSchema (packages/zorgo/universal/types/sources.ts)
  dev: __DEV__,  // Next.js: process.env.NODE_ENV !== "production"
  getContext: () => ({
    session_id:   SessionStore.getState().sessionId,
    location_id:  LocationStore.getState().selectedLocation?.location_id ?? null,
    franchise_id: LocationStore.getState().franchiseId ?? null,
  }),
});
```

**2. Import it at boot** — a side-effect import in the app's root layout so `createLog`
runs on startup:

```ts
// expo-router (POS, kiosk) — no @/ alias, use a relative path, in app/_layout.tsx:
import "../lib/log";

// Next.js (KDS, zorgo_site) — @/ alias available, in app/layout.tsx:
import "@/lib/log";
```

> Keep `log.ts` **out** of the expo-router `app/` directory — files there are treated as
> routes, producing a phantom `/log` route and a "missing default export" warning.

**3. Devices only — start the health heartbeat** in the app's Mount component / hook once
the device is authenticated; cleanup on unmount:

```ts
useEffect(() => {
  if (!device) return;
  HealthStore.getState().startHeartbeat(collectPosHealth, 10 * 60 * 1000);
  return () => HealthStore.getState().stopHeartbeat();
}, [device]);
```

**Adding a new event type**

- Add a descriptor in `packages/zorgo/universal/log/events/<domain>.ts` using `build()`
- Each domain is exported by name (`order`, `payment`, `device`, `api`, `website`)
- Emit: `log.info(<domain>.<event>, payload)`

### Event namespaces (`@zorgo/universal/log/events`)

All event descriptors are colocated by domain:


| File         | Events                                                           |
| ------------ | ---------------------------------------------------------------- |
| `device.ts`  | `status_changed`, `check_failed`, `check_recovered`              |
| `order.ts`   | `placed`, `failed`, `completed`, `cancelled`, `realtime_disconnected` |
| `payment.ts` | `captured`, `failed`, `refunded`                                 |
| `api.ts`     | API-level events                                                 |
| `website.ts` | `session_started`, `session_ended`, `page_viewed`, `page_exited`, `short_url_clicked` |


Import pattern:

```ts
import { website } from "@zorgo/universal/log";
log.info(website.page_viewed, { path, referrer });
```



### Backend transport

`POST /events` (main_service) validates source against auth context, then enqueues to a BullMQ `events` queue. A background worker batch-inserts into the `events` Supabase table. Returns `{ ok: true }` immediately.

### `createBackendLog` (backend only)

Backend services use `createBackendLog` from `@zorgo/backend/log`, which writes directly via the Supabase service_role client — no HTTP hop.

---



## Device Health



### `HealthStore`

Each native app starts a heartbeat on device initialization:

```ts
HealthStore.getState().startHeartbeat(collectPosHealth, 10 * 60 * 1000);
```

`startHeartbeat(collect: () => Promise<HealthSnapshot>, intervalMs?: number)` — default interval 30s:

- Calls `collect()` immediately, then on the interval
- POSTs `{ platform, checks }` to `POST /device-health`
- On success, caches the returned `HealthRow` in `HealthStore.health` and updates `lastHeartbeatAt`



### Health snapshot collectors


| File                                               | Platform  |
| -------------------------------------------------- | --------- |
| `packages/zorgo/native/utils/posHealthChecks.ts`   | `"pos"`             |
| `packages/zorgo/native/utils/kioskHealthChecks.ts` | `"kiosk"`           |
| `apps/zorgo_kds/lib/kdsHealthChecks.ts`            | `"kitchen_display"` |


Each file exports one collector named `collect<Platform>Health` (e.g. `collectPosHealth`,
`collectKioskHealth`, `collectKdsHealth`) returning a `HealthSnapshot = { platform, checks }`,
where `checks` is a map of check keys to `{ healthy: boolean }`.

### Check severity & per-device overrides

Each check has a registry severity in `health.ts` (`critical | warning | info`):

- `critical` failure → device `unhealthy`
- `warning` failure → device `degraded`
- `info` failure → ignored (shown, but doesn't affect status)

Severity is per-device tunable via `health.check_overrides` (a `{ check_key: severity }`
map, server-owned — the device never sends it). Example: a new location's POS starts as
an online-order viewing tablet with no printer, so it overrides `printer_connected → info`;
once printing goes live, clear the override to restore `critical`. `deriveHealthStatus`
reads `override ?? registry default`. Set via `PATCH /device-health/:deviceId/overrides`
(dashboard auth); status is recomputed immediately so the change lands without waiting for
the next beat.

### Backend `/device-health`

1. Validates platform matches auth token
2. Derives overall status via `deriveHealthStatus(defs, checks, check_overrides)`
3. Stamps `franchise_id`/`location_id` from the device's binding (`devices → locations`),
   never from the client; `check_overrides` is preserved (not clobbered) on the upsert
4. Upserts the `health` row
5. Emits `events.device.status_changed` / `check_failed` / `check_recovered` events for any
   transitions (auth middleware stamps `device_id`; the route adds franchise/location scope)

### Device liveness (offline detection)

Heartbeats stopping is the failure that matters most and the one a device can't self-report.
A **dead man's switch** covers it: each `POST /device-health` re-arms a BullMQ delayed job
(`device-liveness` queue, `jobId = deadman:<deviceId>`, delay = 2× the 10-min POS beat).
While a device beats, the deadline keeps getting pushed back and the job never fires. If a
device goes silent past the window, `deviceLivenessWorker` fires, re-checks `last_heartbeat_at`
staleness (guards against races), flips the row to `offline`, and emits
`events.device.status_changed → offline`. Recovery is automatic: the next beat re-derives a
live status and re-arms the switch. This materialized `offline` transition is the substrate
for alerting (Slack/email) — a stored status that can't lie when a device goes dark.

---

## Teardown Checklist

Run `supabase/migrations/20260706_drop_interactions.sql` only after all boxes are checked:

- [ ] All POS/kiosk/KDS devices updated and confirmed emitting to `events`
- [ ] Website metrics confirmed showing data from `events` (spot-check in portal)
- [ ] `trackServerInteraction` callers audited or migrated
- [ ] `diagnostics.ts` `loadRunInteractions` still reads `interactions` — decide before drop
- [ ] Run `supabase/migrations/20260706_drop_interactions.sql` after checking all boxes


