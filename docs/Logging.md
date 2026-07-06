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
// e.g. apps/zorgo_pos/app/log.ts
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

### Event namespaces (`@zorgo/universal/log/events`)

All event descriptors are colocated by domain:


| File         | Events                                                           |
| ------------ | ---------------------------------------------------------------- |
| `device.ts`  | `status_changed`, `check_failed`, `check_recovered`              |
| `order.ts`   | order lifecycle events                                           |
| `payment.ts` | payment lifecycle events                                         |
| `api.ts`     | API-level events                                                 |
| `website.ts` | `session_started`, `session_ended`, `page_viewed`, `page_exited` |


Import pattern:

```ts
import { events } from "@zorgo/universal/log";
log.info(events.website.page_viewed, { path, referrer });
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
HealthStore.getState().startHeartbeat(collectPosHeartbeatSnapshot, 10 * 60 * 1000);
```

`startHeartbeat(collect, intervalMs?)`:

- Calls `collect()` immediately, then on the interval
- POSTs `{ platform, checks }` to `POST /device-health`
- On success, caches the returned `HealthRow` in `HealthStore.health` and updates `lastHeartbeatAt`



### Health snapshot collectors


| File                                               | Platform  |
| -------------------------------------------------- | --------- |
| `packages/zorgo/native/utils/posHealthChecks.ts`   | `"pos"`   |
| `packages/zorgo/native/utils/kioskHealthChecks.ts` | `"kiosk"` |


Each returns a `HealthSnapshot = { platform, checks }` where `checks` is a map of check keys to `{ healthy: boolean }`.

### Backend `/device-health`

1. Validates platform matches auth token
2. Derives overall status via `deriveHealthStatus`
3. Upserts the `health` row
4. Emits `events.device.status_changed` / `check_failed` / `check_recovered` events for any transitions

---

