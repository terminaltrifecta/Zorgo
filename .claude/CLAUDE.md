# CLAUDE.md

Zorgo is an agentic restaurant tech ecosystem — a monorepo of POS, kiosk, ordering sites, and shared packages for restaurant franchises.

---

## Architectural discipline (read before writing code)

You have a bias toward the locally convenient choice. In this codebase the locally
convenient choice is almost always the globally corrosive one (it duplicates, it
drifts, it can't be found later). When a decision feels like it has an easy
shortcut, treat that feeling as the signal to stop and do the more integrated thing.
Optimize for whoever maintains this six months from now, not for finishing this turn.

These checks fire on the ACTION, not on the plan. Run them mid-implementation every
time, not just while planning.

**Before creating ANY util, component, or type:**
1. Search the live codebase first (grep/ls the relevant dirs). Paste what you found
   that is adjacent to what you need — do not rely on memory or on any doc, which
   may be stale.
2. Default order: REUSE as-is > EXTEND an existing one to cover the new case >
   create new (last resort). If an existing thing is one prop/param away from
   fitting, extend it — do not fork it.
3. If you create new anyway, justify in ONE sentence why nothing found could be
   extended. No justification = you haven't searched hard enough.

**Types:** check `packages/zorgo/universal/interfaces.ts` before writing any new
type or interface. Fewer types is better; a slightly-broad existing type beats a
precise new one.

**Placement — route, don't guess:**
- Shared utils used in 2+ apps → `packages/zorgo/universal/utils/` (or `/native`, `/backend`)
- Fits an existing category file → add it there, do NOT make a new file
- Single-app only → that app's local `utils/`
- Only used inside one util file → keep it private, do not export
- Web components shared across 2+ ordering sites → `packages/website-core/src/components/`
- Cross-platform (web + native) components → `packages/zorgo/universal/components/`
- Single-app component → that app's local `components/`

**Tailwind:** use the default scale (w-4, text-sm, p-2, gap-3). Arbitrary values
(`text-[11px]`, `w-3.5`) are a smell. Round to the nearest scale step, or flag that
the design needs a real token we should add — never silently invent a one-off.

**Libraries:** before adding a dependency, check if something we already depend on
does it, then if an existing util does it. A new dependency clears a higher bar than
"it would work."

**Stores stay dumb:** stores live in `packages/zorgo/universal/store/` or the native
shared package. They fetch data and keep it accurate (listeners, mutators). No
filtering/sorting, no thin wrappers.

**Utils stay pure:** keep utils deterministic — same inputs, same output, no side
effects. Do not export a util that is only used inside its own file.

If you spot existing code that violates any of the above while you're in the area,
flag it rather than silently matching it. If the fix is small, suggest handling it
on the spot.

---

## What Zorgo Is

**Mission Statement**: to make the operations of restaurant franchises of all sizes *much easier* and *much better* via an interconnected, agentic tech ecosystem.

This involves keeping a *reliable* product suite that is brilliantly intuitive to use but packs a *massive punch* in terms of the benefits it brings.

### Current Status

- Website core: 2 franchises/4 locations (we manage their websites currently, but in the long term we will publisize website-core for restaurants to manage their own)
- Kiosk: 1 franchise/1 location (currently inactive. problems with auth and reader connection + we were preoccupied with pos launch)
- POS: 1 franchise/1 location (active, but used in tandem with existing provider due to Zorgo POS suboptimal UX)

### Ongoing Initiatives

- Improve POS + Kiosk UX so that we can sell more products
- Constantly improve code reusability and organization so updating logic in one place improves it for another app; this increases development speeds.
- Improve reliability: whenever completing a task in a certain sector, any opportunities to improve reusability, organization, or reliability should be taken advantage of. We want to reduce the amount of "garbage code."

## Branding

- We are a **blank-slate platform** — every device-facing surface (POS, kiosk, ordering site) takes on the look and feel of the restaurant running it. `BrandingStore` (`packages/zorgo/universal/store/BrandingStore.ts`) pulls franchise-specific branding info that we embed into tailwind/nativewind to style apps.
- Zorgo's own surfaces (the dashboard, marketing site, onboarding) use a dark, neutral aesthetic — not a product color.

The design principles we value are:
1. **Speed** — Every interaction should feel instant.
2. **Clarity** — Visual hierarchy should always be considered so that the software is intuitive to use.
3. **Consistency** — Across a product, consistent appearance is pivotal to customer satisfaction.
4. **Delight in the details** — Micro-interactions, smooth transitions, and thoughtful empty states make the difference between software people tolerate and software they love.

## Monorepo Structure

Turborepo monorepo managed with pnpm. See root `package.json` for all dev/build/deploy commands.

### Apps

| Path | What it is |
|---|---|
| `apps/zorgo_pos` | staff-facing POS system |
| `apps/zorgo_kiosk` | customer-facing kiosk |
| `apps/zorgo_site` | zorgo control center |
| `apps/zorgo_kds` | KDS; currently being demoed |
| `apps/zorgo_dev_portal` | The develoepr dashboard where zorgo representatives can debug & work | 
| `apps/zorgo_backend/api/gateway` | the home of our authentication / rate limiting and where all requests initially go |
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

`universal/interfaces.ts` is the single source of truth for all primary types (`Franchise`, `Location`, `Employee`, `FranchiseBranding`, `Platforms` enum, etc.).

## Documentation

The `docs/` directory is the intended home for feature-level documentation (it is currently incomplete). Going forward, each significant feature should be documented there. When exploring an unfamiliar feature area, check `docs/` first — then fall back to reading the code.

- Do not include any comments unless they are necessary to clear up confusion about non-obvious logic (i.e., no comments responding to the user about the task at hand)

## Database

We use Supabase PostgreSQL. Migrations live in `supabase/migrations/` but we apply them manually via the Supabase website. Row-level security (RLS) is enforced across most tables.

## Agent skills

### Issue tracker

Issues are tracked in Linear (project: Zorgo). See `docs/agents/issue-tracker.md`.

Multi-context layout — `CONTEXT-MAP.md` at the root points to per-area `CONTEXT.md` files under `docs/`. See `docs/agents/domain.md`.

## Tool Usage Directives
- ALWAYS use the dedicated Read tool to read files.
- ALWAYS use the dedicated Glob tool to search for files.