# Logging Refactor Plan (ZOR-280 + Events Infrastructure)

> Temp file — delete when all buckets are shipped.
> Full architectural context lives in `docs/Logging.md`.

---

## Decisions (15 Q&A locked)

| # | Decision | Answer |
|---|---|---|
| 1 | `interactions` fate | Deprecated — table stays until callers migrated in follow-up PR; do NOT drop table now |
| 2 | Device event transport | `createLog` POSTs to `POST /events` via `apiFetch` (device JWT handled automatically) |
| 3 | Backend event transport | `createBackendLog` embeds its own Supabase service_role logic directly — no longer calls `createLog` |
| 4 | `createLog` options | `{ source: Source, getContext?: () => EventContext, dev?: boolean }` — drop `client` and `onEmit` |
| 5 | `dev` mode | When `dev: true`, `console.log` the event instead of POSTing — prevents dev data polluting prod |
| 6 | App logger setup | Module singleton per app: `export const log = createLog({ source: "pos", dev: __DEV__ })` in `apps/zorgo_pos/src/log.ts` etc. |
| 7 | `/events` queue | BullMQ (new pattern, Redis already in main_service). main_service enqueues, background_workers drains + batch inserts |
| 8 | `/events` payload | Single event per POST — queue handles batching before DB write. Returns 200 immediately |
| 9 | Source validation on `/events` | `authContext.type === "device"` + `authContext.platform` must exactly match `source`. `type === "site"` → source must be `"restaurant_site"`. `type === "dashboard"` → source must be `"zorgo_site"` or `"developer_dashboard"`. `"backend"` not reachable via HTTP. |
| 10 | HealthStore shape | `{ health: HealthRow \| null, heartbeatScheduled: boolean, lastHeartbeatAt: string \| null, startHeartbeat, stopHeartbeat }` |
| 11 | `health` field | Cached full `HealthRow` from `/device-health` POST response. `heartbeatScheduled` = interval is set. `lastHeartbeatAt` = last *successful* POST timestamp. Together these guard against silent drops. |
| 12 | `startHeartbeat` collect type | `collect: () => Promise<Pick<HealthRow, "platform" \| "checks">>` — device_id read from `DeviceStore.getState().device?.device_id` inside the heartbeat |
| 13 | `/device-health` response | Returns full upserted `HealthRow` — HealthStore caches it as `health` |
| 14 | LogStore fate | Stripped to `track`/`pushInteractionQueue` only + ponytail deprecation comment. New `HealthStore` is clean from day one. |
| 15 | `track` caller migration | Out of scope for this PR. OrderStore, StripeStore etc. keep calling `LogStore.track(...)` until follow-up. |

### Ponytail notes to include in code

- **HealthStore**: `// ponytail: LogStore (interactions/track system) is deprecated and ready to delete — migrate all LogStore.track() callers then delete LogStore. See docs/Logging.md for architecture overview.`
- **LogStore** (top of file): `// ponytail: deprecated — interactions system being replaced by POST /events. Delete this file once all track() callers are migrated to createLog().`
- **`/events` route source validation**: `// ponytail: expand authContext types when zorgo_site/developer_dashboard become distinct auth types (site→restaurant_site, dashboard→zorgo_site, developer_dashboard new type).`
- **LogStore `track`/`pushInteractionQueue`**: `// ponytail: delete when all callers migrated to createLog() + POST /events. See docs/Logging.md.`

---

## Bucket 1 — Backend: `/events` endpoint + BullMQ [ ]

### New files
- `apps/zorgo_backend/services/main_service/src/routes/events.ts` — protected Hono route
- `apps/zorgo_backend/services/background_workers/src/workers/eventDrainWorker.ts` — BullMQ worker

### Changes
- `apps/zorgo_backend/services/main_service/src/server.ts` — register `/events` route
- `apps/zorgo_backend/services/background_workers/src/index.ts` — register eventDrainWorker
- Add `bullmq` to both `main_service/package.json` and `background_workers/package.json`

### `/events` route logic
1. Parse + validate body: `{ source: Source, severity: Severity, event_name: string, payload: Record<string, unknown>, stack_trace?: string | null }`
2. Validate source against authContext (see decision #9) → 403 on mismatch
3. Merge context from authContext: `device_id`, `location_id`, `franchise_id`, `user_id`
4. Enqueue to BullMQ `events` queue → return `{ ok: true }` with 200

### BullMQ drain worker logic
1. Processes jobs from `events` queue in batches
2. Batch inserts into `events` Supabase table via service_role client
3. On insert error: let BullMQ retry (use default retry policy)

---

## Bucket 2 — Backend: `/device-health` endpoint [ ]

### New files
- `apps/zorgo_backend/services/main_service/src/routes/device-health.ts` — protected Hono route

### Changes
- `apps/zorgo_backend/services/main_service/src/server.ts` — register `/device-health` route

### Route logic
1. Parse + validate body: `Pick<HealthRow, "platform" | "checks">` (device_id comes from `authContext.deviceId`)
2. Validate platform matches `authContext.platform`
3. Fetch previous `health` row for `device_id`
4. Derive new status via `deriveHealthStatus(platformDefs, checks)` from `@zorgo/log`
5. Upsert `health` table: `{ device_id, platform, status, checks, last_heartbeat_at: now(), updated_at: now() }`
6. If status changed: emit `event.info(events.device.status_changed, { from: prev?.status ?? null, to: newStatus, reason: null })`
7. Per-check transitions: emit `event.info(events.device.check_failed/check_recovered, { check_key })` for each check that flipped
8. Return full upserted `HealthRow`

---

## Bucket 3 — Universal: `createLog` + HealthStore + LogStore strip [ ]

### `packages/zorgo/universal/log/index.ts` — refactor `createLog`
- Drop `client` option, drop `onEmit` option
- New options: `{ source: Source, getContext?: () => EventContext, dev?: boolean }`
- Transport: `apiFetch("/events", { method: "POST", body: JSON.stringify({...}) })`
- When `dev: true`: `console.log(severity, name, payload)` instead of POST
- `createBackendLog` in `packages/zorgo/backend/log/index.ts` gets its own self-contained emit logic (no longer calls universal `createLog`)

### `packages/zorgo/universal/store/HealthStore.ts` — new file
```ts
interface HealthState {
  health: HealthRow | null;
  heartbeatScheduled: boolean;
  lastHeartbeatAt: string | null;
  startHeartbeat: (collect: () => Promise<Pick<HealthRow, "platform" | "checks">>, intervalMs?: number) => void;
  stopHeartbeat: () => void;
}
```
- `startHeartbeat`: POSTs collect result + `device_id` from DeviceStore to `/device-health`, on success sets `health`, updates `lastHeartbeatAt`, sets `heartbeatScheduled: true`
- `stopHeartbeat`: clears interval, sets `heartbeatScheduled: false`
- Includes ponytail comment about LogStore deletion (see above)

### `packages/zorgo/universal/store/LogStore.ts` — strip
- Remove: `connectivityStatus`, `setConnectivityStatus`, `healthCheckStates`, `overallHealthStatus`, `overallFailureReason`, `applyDeviceHealthChecks`, `trackHealthSignal`, `insertHealthTransition`, `context`, `interactionMetadata`, `interactionSignature`, `setMetadata`, `setSignature`, `initialize`, `startHeartbeat`, `stopHeartbeat`, `buffer`, `info`, `warn`, `error`, `getLogSnapshot`, `reportError`, `logLevel`, `lastErrorSent`, `activeDiagnosticContext`, `diagnosticOrderContexts` and all their setters/getters
- Keep: `track`, `pushInteractionQueue`, `flushNow`, `flushInterval`, `trackingQueue`, `lastInteractionFlushFailed`
- Remove the `buildUniversalSignal` calls in `pushInteractionQueue` (supabase_write_failed / supabase_write_recovered signals) — just set `lastInteractionFlushFailed` flag
- Add ponytail deprecation comment at top of file
- Add ponytail comment on `track`/`pushInteractionQueue`

---

## Bucket 4 — App wiring [ ]

### Per-app log singletons (new files)
- `apps/zorgo_pos/src/log.ts` — `export const log = createLog({ source: "pos", dev: __DEV__ })`
- `apps/zorgo_kiosk/src/log.ts` — `export const log = createLog({ source: "kiosk", dev: __DEV__ })`
- `apps/zorgo_site/src/log.ts` — `export const log = createLog({ source: "zorgo_site", dev: process.env.NODE_ENV === "development" })`
- Restaurant sites: `export const log = createLog({ source: "restaurant_site", dev: ... })`

### `apps/zorgo_pos/app/hooks/usePosLogging.ts`
- Remove effects that call `LogStore.setMetadata`, `LogStore.setSignature`, `LogStore.initialize`
- Keep `startHeartbeat` effect but point to `HealthStore.startHeartbeat(collectPosHeartbeatSnapshot)`
- `collectPosHeartbeatSnapshot` return type: `Promise<Pick<HealthRow, "platform" | "checks">>` → `{ platform: "pos", checks: PosChecks }`

### `packages/zorgo/native/utils/posHealthChecks.ts`
- Rewrite `collectPosHeartbeatSnapshot` → returns `{ platform: "pos", checks: PosChecks }`
- Remove old `DeviceHealthCheckEventContent[]` return type
- `supabase_write` check: `{ healthy: !LogStore.getState().lastInteractionFlushFailed }` (still valid until LogStore deleted)

### Old health artifacts to delete
- `packages/zorgo/universal/deviceHealth.ts`
- `packages/zorgo/universal/posHealthChecks.ts`
- `packages/zorgo/native/health/posHealthRegistry.ts`
- `packages/zorgo/native/utils/kioskHealthChecks.ts` (rewrite, not delete — return `KioskChecks`)

### `packages/zorgo/universal/interactionEvents.ts`
- Remove `device_health_check` and `device_sync_signal` event types + their `deviceHealth` import

### Other cleanup
- `apps/zorgo_pos/app/hooks/usePosIncomingOrderPrinting.ts` — remove `order_received` signal call (telemetry-only, no replacement needed)
- `packages/zorgo/native/components/Receipt.tsx` — remove stale `buildPosSignal` import

---

## Status

- [x] Architecture grilled and locked (15 decisions)
- [x] Bucket 1: `/events` + BullMQ
- [x] Bucket 2: `/device-health`
- [ ] Bucket 3: `createLog` + HealthStore + LogStore strip
- [ ] Bucket 4: App wiring
- [ ] Update `docs/Logging.md` with final architecture
- [ ] Delete this file
