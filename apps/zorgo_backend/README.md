# Zorgo Backend Services

> Express REST API, pg-boss background workers, and a Python ML API — the three processes that power ordering, messaging, payments, and image processing for Zorgo.

## Architecture

```mermaid
graph TD
    subgraph clients [Clients]
        Site["zorgo_site (Next.js)"]
        Kiosk["zorgo_kiosk (Expo)"]
        POS["zorgo_pos (Expo)"]
    end

    subgraph backend [Backend Services]
        API["main_service\nExpress :4000 dev / :3000 prod"]
        Workers["pg-boss Workers\nSame codebase, separate process"]
        ML["ml_api\nFastAPI :8000"]
    end

    subgraph infra [Infrastructure]
        Supa["Supabase\nPostgres + Storage + Auth"]
        Redis["Upstash Redis"]
        Stripe["Stripe"]
        Twilio["Twilio"]
        Gemini["Google Gemini"]
    end

    Site --> API
    Kiosk --> API
    POS --> API

    API -->|enqueue jobs| Workers
    Workers -->|"HTTP (image jobs)"| ML

    API --> Supa
    API --> Redis
    API --> Stripe
    API --> Twilio
    Workers --> Supa
    Workers --> Twilio
    ML --> Supa
    ML --> Gemini
```

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | 18+ | main_service and workers |
| pnpm | 9+ | Package manager (monorepo) |
| Python | 3.13 | ml_api |
| pip | latest | Python dependencies |
| Supabase CLI | latest | Local database (optional) |

## Environment Variables

No `.env.example` exists yet. Use this table as your reference. All variables go in `apps/zorgo_backend/api/main_service/.env` unless noted otherwise.

### Shared (used by both main_service and ml_api)

| Variable | Description |
|----------|-------------|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Supabase service-role key (main_service). ml_api also accepts `SUPABASE_KEY`. |

### main_service only

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Postgres connection string (used by pg-boss) |
| `PORT` | Server port. `.env` default: `4000`. Railway prod: `3000`. |
| `NODE_ENV` | `development` or `production` |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `WEBHOOK_SECRET` | Stripe webhook signing secret |
| `RESEND_API_KEY` | Resend email API key |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis URL |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis token |
| `TWILIO_API_KEY_SID` | Twilio API key SID |
| `TWILIO_API_KEY_SECRET` | Twilio API key secret |
| `ML_API_BASE_URL` | URL of the running ml_api. Leave blank for `http://127.0.0.1:8000` locally. Set to the Railway internal URL in prod. |

### ml_api only

| Variable | Description |
|----------|-------------|
| `GEMINI_API_KEY` | Google Gemini API key (image editing) |
| `GEMINI_IMAGE_EDIT_MODEL` | Optional. Defaults to `gemini-2.5-flash-image`. |

## Running Locally

You need three processes running in separate terminals.

### 1. main_service (Express API)

```bash
cd apps/zorgo_backend/api/main_service
pnpm dev
```

Starts on the port defined in `.env` (default `4000`). Uses `ts-node` with hot reload.

### 2. Workers (pg-boss consumers)

```bash
cd apps/zorgo_backend/api/main_service
pnpm dev:workers
```

Same codebase as main_service, separate process. Registers pg-boss workers: fan-out (`big-blasts`), SMS executor (`individual-sms`), and image processing (`image-processing`). Personal marketer scheduling runs in **agent_service** (see below), not here.

### 3. ml_api (Python FastAPI)

With Homebrew Python, create a venv once then install deps: `python3.13 -m venv apps/zorgo_backend/api/ml_api/.venv`, `source apps/zorgo_backend/api/ml_api/.venv/bin/activate`, `pip install -r apps/zorgo_backend/api/ml_api/requirements.txt`. From repo root:

```bash
pnpm backend:image-processing
```

Starts on port `8000` with auto-reload.

### Quick start (all three)

```bash
# Terminal 1
cd apps/zorgo_backend/api/main_service && pnpm dev

# Terminal 2
cd apps/zorgo_backend/api/main_service && pnpm dev:workers

# Terminal 3 (from repo root)
pnpm backend:image-processing
```

## What Each Service Does

### main_service

The primary REST API consumed by the site, kiosk, and POS. Routes are registered in `src/server.ts` behind JWT or API-key auth middleware.

| Route | Purpose |
|-------|---------|
| `POST /create-order` | Create a new order |
| `POST /create-payment-intent` | Stripe payment intent |
| `POST /webhook` | Stripe webhook handler (raw body) |
| `POST /cash-charge` | Record a cash payment |
| `POST /connection-token` | Stripe Terminal connection token |
| `POST /print-receipt` | Send receipt to Star printer |
| `POST /send-receipt` | Email receipt via Resend |
| `POST /message-blasts` | Enqueue SMS blast via pg-boss |
| `POST /send-sms` | Send a single SMS |
| `POST /metrics` | Fetch business metrics |
| `POST /refund` | Refund an order's charges |
| `POST /item-image/:baseItemId` | Upload item image; stages to Supabase Storage and enqueues processing job |
| `POST /contact` | Contact form submission (with file attachments) |
| `GET /s/:slug` | Resolve a short URL slug |
| `GET /health` | Health check |

### Workers

Background job consumers powered by pg-boss. All workers live in `src/messaging/workers/` and are registered in `src/workers/runMessagingWorkers.ts`.

| Worker | Queue | What it does |
|--------|-------|--------------|
| Fan-out | `big-blasts` | Takes a blast job, filters eligible customers, enqueues one `individual-sms` job per recipient |
| SMS executor | `individual-sms` | Sends a single SMS via Twilio |
| Image processing | `image-processing` | Downloads staged image from Supabase Storage, forwards to ml_api for processing, updates `base_items.image_path`, cleans up staging file |

> **Note:** Personal marketer scheduling runs in **agent_service** (`personal-marketer` skill). On each schedule it inserts a `message_blasts` row and enqueues `big-blasts` via the shared `@zorgo/backend` helpers (same pipeline as manual blasts from `main_service`).

### ml_api

Python FastAPI service handling image processing and recommendation endpoints.

| Endpoint | Purpose |
|----------|---------|
| `POST /api/v1/image/process` | Runs the image pipeline: background removal (rembg), lighting adjustment, optional Gemini generative edit. Uploads the result to Supabase Storage. |
| `POST /api/v2/phone/initialize-user` | Initialize a user profile by phone number |
| `POST /api/v2/phone/tinder-swipe` | Record swipe interactions for recommendations |
| `POST /api/v2/phone/get-recommended-items` | Get personalized menu item recommendations |
| `GET /health` | Health check |

## Production Deployment (Railway)

All production config lives in [`railway.toml`](../../railway.toml) at the repo root.

### Railway services

| Service | Root directory | Builder | Start command |
|---------|----------------|---------|---------------|
| `main_api_service` | `.` (monorepo root) | Railpack | `cd apps/zorgo_backend/api/main_service && pnpm start` |
| `ml_api_service` | `apps/zorgo_backend/api/ml_api` | Nixpacks | `uvicorn app.simple_main:app --host 0.0.0.0 --port $PORT` |
| `vector_worker_service` | `apps/zorgo_backend/api/vector_worker` | Nixpacks | `python main.py` (cron: `0 2 * * *`) |
| `voice_ordering_service` | `apps/voice_ordering_service` | Nixpacks | `node index.js` |

### How workers run in production

In development, workers run as a separate process (`pnpm dev:workers`). In production, `server.ts` calls `startBoss()` on boot, which initializes pg-boss and creates all queues. The workers are registered inside the same process — Railway runs only `pnpm start` (which is `node dist/server.js`).

### Build pipeline

- **Node (main_service):** Railpack runs `pnpm turbo run build --filter=main-service`, which compiles TypeScript to `dist/` via tsup.
- **Python (ml_api):** Nixpacks auto-detects `requirements.txt` and installs dependencies.

## Development vs Production

| Concern | Development | Production |
|---------|-------------|------------|
| API port | `4000` (from `.env`) | `3000` (Railway) |
| Runtime | `ts-node` (TypeScript directly) | `node dist/server.js` (compiled) |
| Hot reload | Yes (`--reload` for ml_api, ts-node for Node) | No |
| ML API URL | `http://127.0.0.1:8000` (default fallback) | Railway internal URL via `ML_API_BASE_URL` |
| Supabase | Remote project (or local via Supabase CLI) | Remote Supabase project |
| Workers | Separate process (`pnpm dev:workers`) | In-process via `startBoss()` on server boot |
| Logs | stdout in your terminal | Railway log viewer |

## Useful Commands

Run these from `apps/zorgo_backend/api/main_service/` unless noted.

| Command | What it does |
|---------|--------------|
| `pnpm dev` | Start main_service with ts-node |
| `pnpm dev:workers` | Start pg-boss workers |
| `pnpm build` | Compile to `dist/` via tsup |
| `pnpm start` | Run compiled server (`dist/server.js`) |
| `pip install -r apps/zorgo_backend/api/ml_api/requirements.txt` | Install ml_api Python deps (run inside venv on Homebrew Python) |
| `pnpm backend:image-processing` | Start ml_api (from repo root) |
