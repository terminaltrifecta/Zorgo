# CLAUDE.md

Zorgo is an agentic restaurant tech ecosystem — a monorepo of POS, kiosk, ordering sites, and shared packages for restaurant franchises.

---

## Architectural discipline (read before writing code)

The locally convenient choice (new file, new type, quick duplicate) is usually the
globally corrosive one here — it duplicates, drifts, and can't be found later. Run
these checks on every action, not just while planning.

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
precise new one. Design deep: one canonical type per concept (`Location`), not
fragments (`LocationHours` + `LocationBasics`) a caller has to learn separately —
extend the canonical type, don't split it. Real violations exist today; fix them
when you're in the area rather than adding another fragment next to them.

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

**Comments:** none unless clearing up genuinely non-obvious logic (a hidden
constraint, an invariant, a workaround) — no comments narrating the task, a bug's
history, or what the code already says via naming.

If you spot existing code that violates any of the above while you're in the area,
flag it rather than silently matching it. If the fix is small, suggest handling it
on the spot.

---

## Branding

- We are a **blank-slate platform** — every device-facing surface (POS, kiosk, ordering site) takes on the look and feel of the restaurant running it. `BrandingStore` (`packages/zorgo/universal/store/BrandingStore.ts`) pulls franchise-specific branding info that we embed into tailwind/nativewind to style apps.
- Zorgo's own surfaces (the dashboard, marketing site, onboarding) use a dark, neutral aesthetic — not a product color.

## Monorepo Structure

Turborepo monorepo managed with pnpm. See root `package.json` for all dev/build/deploy commands.

### Apps

| Path | What it is |
|---|---|
| `apps/zorgo_pos` | staff-facing POS system |
| `apps/zorgo_kiosk` | customer-facing kiosk |
| `apps/zorgo_site` | zorgo control center |
| `apps/zorgo_kds` | kitchen display system |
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

## Database

We use Supabase PostgreSQL. Migrations live in `supabase/migrations/` but we apply them manually via the Supabase website. Row-level security (RLS) is enforced across most tables.

## Testing (non-negotiable)

**Every pipeline you build ships with a vitest file, and you run it before you say you are done.**
Not "tests would go here", not "add tests later" — written, run, passing, with the output shown.
Work reported as complete without a passing test run is not complete.

- **Runner:** `pnpm test` (= `vitest run`) **from the repo root**. The only root `vitest.config.ts`
  is at the root and it loads `./test/vitest.setup.ts`; running vitest from inside `packages/zorgo`
  fails on the missing setup file. `apps/zorgo_backend/services/agent_service` has its own config
  (`include: ["src/**/*.test.ts"]`) and runs via `pnpm test` in that dir.
- **Placement:** colocated `*.test.ts` next to the source — `userSettingsUtils.ts` →
  `userSettingsUtils.test.ts`. Never a separate `__tests__/` tree.
- **`globals: false`** in both configs — import `describe`/`it`/`expect`/`vi` from `"vitest"`
  explicitly.
- **No live services.** Hand-roll the thin fake (see `userSettingsUtils.test.ts`'s `captureUpsert`,
  which captures the Supabase upsert payload). No test DB, no network, no Twilio/Resend/Stripe calls.
- **Test the decision, not the plumbing.** A branch, a filter, a permission intersection, a consent
  gate, a money path, a parser, a retry/dedupe key — those get a case each, including the boundary
  that would break them. Skip tests for a pass-through wrapper.
- **Every bug fix starts with the failing case.** Reproduce it in a test first, then fix.

Before finishing, state which test files you added and paste the `vitest run` summary. If a test
cannot be written for something, say so explicitly and why — do not go quiet about it.

## Agent skills

### Issue tracker

Issues are tracked in Linear (project: Zorgo). See `docs/agents/issue-tracker.md`.

Multi-context layout — `CONTEXT-MAP.md` at the root points to per-area `CONTEXT.md` files under `docs/`. See `docs/agents/domain.md`.

## Tool Usage Directives
- ALWAYS use the dedicated Read tool to read files.
- ALWAYS use the dedicated Glob tool to search for files.

## Collaboration
- Only write auto-memory when explicitly told to "remember" something — no autonomous saves.
- Propose non-trivial edits and wait for explicit go-ahead, even mid-discussion in a grill session — a proposed fix isn't approval to apply it.
- Grill non-trivial plans (architecture/reuse/scale) via AskUserQuestion before writing the plan file.
- Batch multi-ticket work into review checkpoints by blast radius, not ticket count; verify docs/ADRs against actual code before trusting a stated invariant.