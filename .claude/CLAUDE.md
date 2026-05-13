# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What Zorgo Is

Zorgo is an agentic restaurant POS ecosystem. It is a **blank-slate platform** — every device-facing surface (POS, kiosk, ordering site) takes on the look and feel of the restaurant running it. `BrandingStore` (`packages/zorgo/universal/store/BrandingStore.ts`) fetches `primary_color`, `accent_color`, and `background_color` from the `franchise_branding` table at runtime and auto-derives text contrast via the `color` library. Never assume any specific color scheme on restaurant-facing surfaces. Zorgo's own surfaces (the dashboard, marketing site, onboarding) use a dark, neutral aesthetic — not a product color.

## Monorepo Structure

Turborepo monorepo managed with pnpm 9. See root `package.json` for all dev/build/deploy commands.

### Apps

| Path | What it is |
|---|---|
| `apps/zorgo_pos` | Staff POS — React Native + Expo, Redux |
| `apps/zorgo_kiosk` | Customer kiosk — React Native + Expo, Redux |
| `apps/zorgo_site` | Business dashboard + marketing site — Next.js 15, deployed to Cloudflare via OpenNext |
| `apps/zorgo_kds` | Kitchen display system — Next.js + Tauri |
| `apps/zorgo_backend/api/main_service` | Express REST API — payments, orders, receipts, Stripe |
| `apps/zorgo_backend/api/agent_service` | Autonomous agent engine — pg-boss scheduling, skill execution |
| `apps/zorgo_backend/api/background_workers` | pg-boss workers — SMS fan-out, image processing |
| `apps/zorgo_backend/api/ml_api` | Python/FastAPI ML service |
| `apps/restaurants/` | Per-restaurant ordering websites (amigosstreettacos, fronteragrill, zestia) |

### Shared Package (`@zorgo`)

`packages/zorgo` is the central shared library imported as `@zorgo` in every app. Three entry points:

- `@zorgo` → `universal/` — cross-platform stores, interfaces, schemas, utils
- `@zorgo/backend/*` → backend-only utilities (Supabase admin client, pg pool, messaging)
- `@zorgo/native/*` → React Native-only utilities and components

`universal/interfaces.ts` is the single source of truth for all domain types (`Franchise`, `Location`, `Employee`, `FranchiseBranding`, `Platforms` enum, etc.). Always look here before defining new types.

## How to Write Organized Code

### Stores

Stores live in `packages/zorgo/universal/store/` (Zustand) or alongside their app (Redux slices in mobile apps). Keep stores **lightweight and informative**: they hold state and expose simple actions, but contain minimal logic. A store should answer "what is the current state?" not "how do we compute things?"

- Fetch from Supabase, set state, expose reset — that's the pattern
- Derived values and business logic belong in utils, not stores
- Stores that span both web and mobile live in `universal/store/`; app-specific state lives next to the app

### Utils

Utils live in `packages/zorgo/universal/utils/` or in an app's local `utils/` folder. Keep them **deterministic and pure** where possible — given the same inputs, return the same output with no side effects. This makes them easy to test and reason about.

- `menuUtils.ts`, `orderUtils.ts`, `priceUtils.ts`, `receiptUtils.ts`, etc. are the canonical calculation layer
- If logic appears in more than one app, it belongs in `universal/utils/`
- Avoid putting fetch calls or Supabase queries inside utils — those go in stores or route handlers

### Components

We no longer use Shadcn. Components are built from scratch on a per-surface basis. When a component is general enough to be reused across apps, move it into `packages/zorgo/universal/components/` or `packages/zorgo/native/components/`. Prefer composing small, focused components over building large ones.

## Documentation

The `docs/` directory is the intended home for feature-level documentation (it is currently incomplete). Going forward, each significant feature should be documented there. When exploring an unfamiliar feature area, check `docs/` first — then fall back to reading the code.

## Database

Supabase PostgreSQL. Migrations live in `supabase/migrations/`. Row-level security (RLS) is enforced across most tables — be careful when writing migrations that touch RLS policies or add new tables.

## Design Principles

1. **Blank slate, not branded** — Restaurant-facing surfaces exist to serve the restaurant's brand. Never impose Zorgo's own aesthetic there.
2. **Speed is respect** — Every interaction should feel instant. Restaurant operators don't have time to wait.
3. **Clarity over decoration** — Information hierarchy is everything. Every element earns its place.
4. **Touch-first, responsive always** — The kiosk is a touchscreen, the POS is a tablet, the dashboard is a laptop. Every surface should feel native to its device.
5. **Delight in the details** — Micro-interactions, smooth transitions, and thoughtful empty states make the difference between software people tolerate and software they love.

### Accessibility
- Semantic HTML, sufficient color contrast, keyboard navigation as a baseline
- Touch-friendly hit targets (minimum 44px) on kiosk and POS
- `prefers-reduced-motion` support where animations are used
