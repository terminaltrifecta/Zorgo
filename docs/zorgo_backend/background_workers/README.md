# Background workers service

This document describes [`apps/zorgo_backend/api/background_workers`](../../../apps/zorgo_backend/api/background_workers): a **separate Node process** that registers **pg-boss** job consumers. The main API ([`main_service`](../../../apps/zorgo_backend/api/main_service)) enqueues work and calls `startBoss()` so queues exist; this service runs the workers that drain those queues.

## What it does

| Folder                  | Queue              | Role                                                                  |
| ----------------------- | ------------------ | --------------------------------------------------------------------- |
| `src/fan-out/`          | `big-blasts`       | Expands a blast into per-recipient `individual-sms` jobs              |
| `src/sms-executor/`     | `individual-sms`   | Sends one SMS via Twilio, short URLs, compliance tracking             |
| `src/image-processing/` | `image-processing` | Staged image → HTTP call to `ml_api` → update `base_items.image_path` |

Shared pg-boss types and client live in [`packages/zorgo/backend`](../../../packages/zorgo/backend) (`getBoss`, `startBoss`, `MessagingQueues`, `cancelQueuedMessages` for opt-out).

SMS blast **domain** code (producer, types, targeting, personalization) remains in **`main_service`**; workers import those modules at build time so one deployable artifact stays self-contained.

## Local development

You typically run **three** processes:

1. **Main API** — `cd apps/zorgo_backend/api/main_service && pnpm dev`
2. **Background workers** — from repo root: `pnpm backend:dev:workers` (runs `pnpm dev` in `background_workers`)
3. **ML API** (for image jobs) — e.g. `pnpm backend:image-processing` from repo root, or run uvicorn in `api/ml_api`

Use the same `.env` pattern as `main_service` for `DATABASE_URL`, `SUPABASE_*`, Twilio, and `ML_API_BASE_URL` pointing at local `ml_api` (default `http://127.0.0.1:8000` if unset).

`MESSAGING_DRY_RUN` defaults to SMS dry-run behavior where applicable.

## Railway

[`railway.toml`](../../../apps/zorgo_backend/api/background_workers/railway.toml) defines **`background_worker_service`** (config-as-code for this service only).

- **Root directory**: monorepo `.` (same as `main_api_service`) so pnpm can resolve `workspace:*` and build with Turbo. In Railway service settings, set **Root Directory** to `.` and point **Config file** at `/apps/zorgo_backend/api/background_workers/railway.toml` (path from repo root).
- **Build**: `pnpm turbo run build --filter=background-workers` (via `RAILPACK_BUILD_COMMAND` in dashboard variables, as in the TOML comments).
- **Start**: `cd apps/zorgo_backend/api/background_workers && pnpm start` → `node -r dotenv/config dist/index.js`

Configure the same secrets as the API where relevant: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, Twilio keys, `ML_API_BASE_URL` (internal URL of `ml_api_service`), `MESSAGING_DRY_RUN`, etc.

`main_api_service` and `background_worker_service` are **two processes**; both need access to Postgres and shared env for messaging and images to function end-to-end.

## Adding a new worker

1. Add a queue name to [`packages/zorgo/backend/messagingQueues.ts`](../../../packages/zorgo/backend/messagingQueues.ts) and ensure it is included in `ALL_MESSAGING_QUEUES` (so `startBoss()` creates the queue).
2. Add a folder under `background_workers/src/<name>/` with a `register…Worker` function.
3. Import and call it from `background_workers/src/index.ts`.
4. Enqueue jobs from `main_service` (or another service) using `getBoss().send(…)` and the same queue constant from `@zorgo/backend`.
