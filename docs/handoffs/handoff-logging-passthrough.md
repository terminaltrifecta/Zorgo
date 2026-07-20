# Handoff — Zorgo logging/health cleanup (branch `logging-v2`)

**Repo:** `/Users/gio/Documents/Code/Zorgo` · **Branch:** `logging-v2` · **Date:** 2026-07-06
**Nothing in the codebase has been edited yet.** Only memory files were written and a task list (#1–#10) was created. T
his is still at the "aligned on plan, about to execute Chunk A" stage — paused on one unresolved factual dispute (see ⚠️
 below).

---

## The job (user's words)
User reworked the logging/health-check system and wants leftover boilerplate from the prior pass removed, the **pristin
e registration pattern for a new app** established and documented in `docs/Logging.md`, and every moving part (session_
id, request_id, device info, logger, health checks) to have one intended setup — with **no old records left in the code
base**. Migrating the deprecated `interactions`/`LogStore` system fully to the new `events` system is in scope: "whatev
er gets in my way of deploying the new system is in scope… we don't want more tech debt."

## Current system (the good core — don't rewrite)
- `createLog({source,getContext,dev})` + a universal `log` **Proxy** singleton → `packages/zorgo/universal/log/index.ts
`. Emits `POST /events` (BullMQ → `events` table). Payloads validated against Zod descriptors.
- Event descriptors: `packages/zorgo/universal/log/events/{device,order,payment,api,website}.ts` built via `log/define.
ts` `build()`.
- Health registry (single source of truth): `packages/zorgo/universal/log/health.ts` — `PosCheckDefs/KioskCheckDefs/Kds
CheckDefs`, `HealthSnapshot`/`HealthRow`, `deriveHealthStatus`.
- `HealthStore` (`packages/zorgo/universal/store/HealthStore.ts`) — `startHeartbeat(collect, intervalMs)` → `POST /devi
ce-health`.
- Backend: `createBackendLog(service, pino)` (`packages/zorgo/backend/log/index.ts`) — ALS request_id middleware, write
s `events` via service-role client. Used by main_service + gateway.
- `events` table schema + indexes: `supabase/migrations/20260629_events_table.sql`, `20260702_events_add_anonymous_cust
omer.sql` (⚠️ `events.anonymous_id` **already indexed** — O needs no new index), `20260703_events_add_service.sql`.

## Findings (verified)
1. **Logger activation gap (DISPUTED — see ⚠️).** No explicit `import` of any app's `app/log.ts`/`lib/log.ts` exists; I
 claimed the `log` Proxy is therefore a permanent no-op in POS/kiosk/site. **User says this is wrong** — imports "certa
inly are there," blocked from showing up "the way imports work." Most likely mechanism: **expo-router eagerly require-c
ontexts everything under `app/`**, so `app/log.ts` runs `createLog()` as a side effect without an explicit import. NOT
yet confirmed. This does NOT cover zorgo_site (`lib/log.ts`, outside app/) or KDS (no log.ts).
2. **Kiosk health is broken** — `apps/zorgo_kiosk/components/Mount.tsx` still uses old `LogStore.setMetadata/setSignatu
re/initialize` + `startHeartbeat(collectKioskHealthChecks)` (renamed fn + wrong store).
3. **KDS health won't compile** — `apps/zorgo_kds/lib/kdsHealthChecks.ts` imports `@zorgo/universal/deviceHealth` and `
posHealthChecks`, both DELETED this branch; `apps/zorgo_kds/hooks/useKdsHeartbeat.ts` on old `LogStore` with ad-hoc `Ma
th.random()` session_id.
4. **Naming drift** — `checkPOSHealth` (`native/utils/posHealthChecks.ts`) vs `collectKioskHeartbeatSnapshot` (`native/
utils/kioskHealthChecks.ts`) vs doc's `collectPosHeartbeatSnapshot`. **Decision: unify to `collect<Platform>Health`.**
5. **POS dupe/dead** — `apps/zorgo_pos/app/hooks/usePosLogging.ts` imported in `Mount.tsx:19` but never called; Mount i
nlines the same heartbeat effect.
6. **StatusBar bug** — `apps/zorgo_pos/app/components/StatusBar.tsx:42` `discoveredPrintersLenwgth` typo breaks `discov
eredPrintersLength` at line 89. (`isConnnected` triple-n typo is systemic in Printer interface — flagged, out of scope
unless trivial.)
7. **Misplaced comment** — `HealthStore.ts:1` has a `ponytail:` comment about LogStore (belongs on LogStore.ts).
8. **`interactions` is already half-dead.** Website now emits to `events` via `createLog` (`packages/website-core/src/h
ooks/useTracking.ts` → `log.info(website.*)`), but readers still hit `interactions`. **This is the deploy blocker.**

## `interactions` → `events` reader/writer map (verified by subagent)
- **Readers still on `interactions`:** 6 website metric files under `apps/zorgo_backend/services/main_service/src/metri
cs/queries/website/` (funnel, traffic, customer, page, marketing, insights); `personal_marketer/messageQueue.ts`; anon→
customer stitch `packages/zorgo/backend/recommendationIdentity.ts` (`stitchAnonymousUser`); order-context `main_service
/lib/utils.ts` (`trackOrderCompleted`, `linkAnonToCustomer`) + `routes/webhook.ts`; diagnostics `routes/diagnostics.ts`
 (`loadRunInteractions`).
- **Writers to delete/neuter:** `packages/zorgo/backend/telemetry.ts` `trackServerInteraction` (~14 callers across agen
t_service, main_service, background_workers); `LogStore.pushInteractionQueue`; `linkAnonToCustomer` UPDATE; client `pac
kages/zorgo/universal/utils/trackPosTelemetry.ts` (callers: CashStore, StripeStore, OrderStore, MenuStore) → `LogStore.
track`.
- Old code files: `LogStore.ts`, `interactionEvents.ts` (deprecated header), `telemetry.ts`, `trackPosTelemetry.ts`, `I
nteractionSchema` in `schemas.ts`.
- Column mapping (interactions→events): `timestamp→created_at`, `project_id→source`, `properties.content→payload`; `ano
nymous_id/customer_id/franchise_id/location_id` already top-level on both. Event-name mapping: `session_start→website.s
ession_started`, `page_view→website.page_viewed`, `page_exit→website.page_exited`, `session_end→website.session_ended`,
 `order_placed→order.placed`, `order_completed→order.completed` (**must be added**), `short_url_click→website.short_url
_clicked` (**must be added**), `pos_payment_failed→payment.failed`.

## Decisions locked with user
- **Scope:** all of Chunk A + kill old-system callsites + delete old code so only the DB-drop remains as the user's fut
ure pass. Metrics get **rewired to `events`** (no new debt).
- **Naming:** `collect<Platform>Health`.
- **KDS is now in PRODUCTION** (was "inactive artifact"). Full parity required. CLAUDE.md is stale on this — user was m
id-editing it (`apps/zorgo_kds` line changed to "currently being demoed"; a table row `| apps/zorgo_` is left dangling/
broken around line 103 — flag, don't silently fix).
- **M (marketing/agent):** set aside. Just neuter `trackServerInteraction` (comment out insert body, keep signature, ad
d deprecation JSDoc). EXCEPT migrate `short_url_click` (in `resolve-slug`) to a `website.short_url_clicked` event as pa
rt of W.
- **O (identity):** **Keep backstitching / `linkAnonToCustomer` denormalization — user overruled my "mapping table" ide
a and was right** (denormalized log, avoids join on the recommendation hot path; `anonymous_id` stays on the row so no
temporal-truth loss). Just retarget `interactions→events`.
- **Z (teardown):** user drops `interactions` + old `device_health` tables themselves later (after deploying all consum
er devices). Do ALL the code work now; stage `DROP` + optional history-backfill SQL in `Logging.md` (do NOT apply). Doc
ument pre-drop checklist: M metrics + diagnostics still read `interactions`.
- **P (pos_telemetry/diagnostics):** neuter `trackPosTelemetry` like `trackServerInteraction`; new `device.*` events co
ver the real signals. Confirm whether the diagnostics UI (`loadRunInteractions`) is still live before deciding P's full
 shape.

## Task list (already created, IDs #1–#10)
A1 rename collectors · A2 wire logger boot-import + KDS `log.ts` · A3 kiosk Mount→HealthStore · A4 KDS heartbeat→Health
Store · A5 dead hook/StatusBar/comment · A6 rewrite `Logging.md` · W website metrics→events · O order.completed + ident
ity retarget · #9 neuter writers + delete dead code · #10 stage DROP/backfill SQL + checklist. Order: **A → W → O**, th
en neuter/stage.

## ⚠️ FIRST ACTION FOR NEXT AGENT
**Resolve finding #1 before editing A2.** Confirm how `app/log.ts` gets loaded in POS/kiosk (check expo-router version
+ whether it require-contexts non-route files under `app/`; check for a "missing default export" route warning; ask the
 user to confirm POS events actually land in the `events` table). Do NOT repeat the flat claim that it's a no-op — the
user has runtime evidence it works. Likely real conclusion: activation works for expo-router apps *implicitly/fragile-l
y* but is missing for Next apps (zorgo_site `lib/log.ts`, KDS none) — so the "intended way" still needs to be made expl
icit + uniform + documented, just not "it's broken everywhere." Be humble and verify.

## Notes / etiquette from this session
- Ponytail mode ACTIVE (full). Memory rules: propose before editing logic; grill before planning; use Read tool not sed
/cat; date-fns is 1st-party; Tailwind multiples of 2. Memory files already updated: `project_kds_in_production.md` + ME
MORY.md index.
- Subagent transcripts (full research) at `/private/tmp/claude-501/-Users-gio-Documents-Code-Zorgo/3b827049-f893-49a4-a
3bb-870b983d39fd/tasks/` (map, consumers, debt, interactions-readers) — don't re-read raw; findings are summarized abov
e.

## Suggested skills
- **`diagnose`** — to settle finding #1 (reproduce/verify the expo-router require-context activation) before touching A
2.
- **`ponytail:ponytail`** (full) — keep the minimal-diff discipline through execution.
- **`grill-with-docs`** or **`architect`** — if the "intended way" for logger activation needs a firmer decision, press
ure-test it against the codebase before writing `Logging.md`.
- **`verify`** / **`run`** — after Chunk A, confirm POS/kiosk/KDS actually emit events + heartbeats at runtime.
- **`code-review`** (medium) — before landing W/O (metric-query retarget is analytics-sensitive).