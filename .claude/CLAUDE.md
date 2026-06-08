# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What Zorgo Is
Zorgo is an agentic restaurant tech ecosystem.

**Mission Statement**: to make the operations of restaurant franchises of all sizes *much easier* and *much better* via an interconnected, agentic tech ecosystem.

This involves keeping a *reliable* product suite that is brilliantly intuitive to use but packs a *massive punch* in terms of the benefits it brings.

### Current Status

- Website core: 2 franchises/4 locations (we manage their websites currently, but in the long term we will publisize website-core for restaurants to manage their own)
- Kiosk: 1 franchise/1 location (currently inactive. problems with auth and reader connection + we were preoccupied with pos launch)
- POS: 1 franchise/1 location (active, but used in tandem with existing provider due to Zorgo POS suboptimal UX)

### Ongoing Initiatives

- Improve POS + Kiosk UX so that we can sell more products
- Constantly improve code reusability and organization so updating logic in one place improves it for another app; this increases development speeds.
- Improve reliability: whenever completing a task in a certain sector, any opportunities to improve reusiability, organization, or reliability should be taken advantage of. We want to reduce the amount of "garbage code."

## Branding

- We are a **blank-slate platform** — every device-facing surface (POS, kiosk, ordering site) takes on the look and feel of the restaurant running it. `BrandingStore` (`packages/zorgo/universal/store/BrandingStore.ts`) pull franchise-specific branding info that we embed into tailwind/nativewind to style apps.
- Zorgo's own surfaces (the dashboard, marketing site, onboarding) use a dark, neutral aesthetic — not a product color.

The design principles we value are:
1. **Speed** — Every interaction should feel instant.
2. **Clarity** — Visual hierarchy should always be considered so that the software is intuitive to use.
3. **Constiency** — Across a product, consistent appearance is pivotal to customer satisfaction.
4. **Delight in the details** — Micro-interactions, smooth transitions, and thoughtful empty states make the difference between software people tolerate and software they love.

## Monorepo Structure

Turborepo monorepo managed with pnpm. See root `package.json` for all dev/build/deploy commands.

### Apps

| Path | What it is |
|---|---|
| `apps/zorgo_pos` | staff-facing POS system |
| `apps/zorgo_kiosk` | customer-facing kiosk |
| `apps/zorgo_site` | zorgo control center |
| `apps/zorgo_kds` | KDS; currently unused artifact; will be revitalized soon |
| `apps/zorgo_backend/api/main_service` | the central monolithic api suite |
| `apps/zorgo_backend/api/agent_service` | zorgo's suite of intelligence. handles asynchronous restaurant operations. we want to expand usage of it whenever possible |
| `apps/zorgo_backend/api/background_workers` | where workers live |
| `apps/zorgo_backend/api/ml_api` | Python/FastAPI ML service |
| `apps/restaurants/` | Per-restaurant ordering websites (amigosstreettacos, fronteragrill, zestia) |

### Shared Package (`@zorgo`)

`packages/zorgo` is the central shared library imported as `@zorgo` in every app. Three entry points:

- `@zorgo` → `universal/` — general zorgo typescript helpers
- `@zorgo/backend/*` → backend-only
- `@zorgo/native/*` → React Native-only

`universal/interfaces.ts` is the single source of truth for all primary types (`Franchise`, `Location`, `Employee`, `FranchiseBranding`, `Platforms` enum, etc.). Less types = better, so always try to reuse types when possible

## How to Write Organized Code

### Stores

Stores live in either the universal or native shared packages. Stores should be **dumb**.

*What should live in a store*:
- Fetching data
- Keeping the data accurate (listeners / functions that change stored data)

*What should NOT live in a store*:
- Filtering/sorting data
- Thin wrappers (i.e., "function getCart() {return cartStore.getState().cart}")

### Utils

Utils live in `packages/zorgo/universal/utils/` or in an app's local `utils/` folder. Keep them **deterministic and pure** where possible — given the same inputs, return the same output with no side effects. This makes them easy to test and reason about.

- Always check for an existing utilities instead of making a new one each time
- If you must make a utility (or set of them), check if they can sensibly fit into an existing category or if a new one is necessary.
- Do not export utilities that are only used within another utility file.

### Organizational Improvement Suggestions
- We are always looking for better ways to do something. If you see that we are not following a best practice or not using a tool that could make our work way easier, suggest this. 

- Be skeptical! We are constantly trying to clean this codebase up from reckless programming, so if you find artifacts that should be imrpoved sometime, ALWAYS suggest that the user makes note of it. If it has a small scope, suggest taking care of it while you're there.


### Best practices

Optimize for minimal surface area. Write deep, highly cohesive modules with clean interfaces (preferrably existing interfaces, not custom ones) that handle complex logic internally while remaining widely reusable. Avoid overfitting functions to single use-cases; instead, scan existing code for utilities to reuse or extend..

## Documentation

The `docs/` directory is the intended home for feature-level documentation (it is currently incomplete). Going forward, each significant feature should be documented there. When exploring an unfamiliar feature area, check `docs/` first — then fall back to reading the code.

## Database

We use Supabase PostgreSQL. Migrations live in `supabase/migrations/` but we apply them manually via the Supabase website. Row-level security (RLS) is enforced across most tables.

## Agent skills

### Issue tracker

Issues are tracked manually in Linear (project: Zorgo). See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five canonical label strings unchanged. See `docs/agents/triage-labels.md`.

### Domain docs

Multi-context layout — `CONTEXT-MAP.md` at the root points to per-area `CONTEXT.md` files under `docs/`. See `docs/agents/domain.md`.