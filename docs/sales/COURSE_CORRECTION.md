# Sales-v3 Course Correction Ledger — EPHEMERAL

**Delete this file once "We're done" below is checked.** This is not documentation — `CONTEXT.md`, `PROGRESS.md`, and the ADRs are the permanent record. This file exists only to sequence the migration off agent_service's skill system and give Gio, me, and any subagent a shared "where are we" pointer. Nothing in here should be cited later as a source of truth; once a phase lands, its facts belong in the permanent docs, not here.

## Ordering rules for subagents
- Don't start a phase whose dependencies aren't checked **and reviewed**.
- Every phase ends with an explicit STOP. A subagent finishing a phase does not chain into the next one — Gio reviews between phases.
- New tech debt spotted mid-phase: log it under "Tech debt sweep" below, don't fix inline unless it blocks the phase you're in.
- Full architecture decisions (types, module map, alerts design, sequencing rationale) live in the ADR-0007 addendum (Phase 0) — link back there instead of re-deriving them here.

## Definition of done
- [x] Phase 0 reviewed
- [ ] Phase 3a reviewed
- [ ] Phase 3b reviewed
- [ ] Phase 3c reviewed (end-to-end tested: single search + a real batch)
- [ ] Phase 3d reviewed
- [ ] Phase 3e reviewed
- [ ] Tech debt sweep triaged
- [ ] This file deleted

---

## Phase 0 — Docs-first groundwork (blocks everything, do first)
- [ ] ADR-0007 addendum: execution location superseded (agent_service/BullMQ → main_service+background_workers/pg-boss); ownership/join decisions unchanged, only *where* they run changes
- [ ] `docs/notifications/CONTEXT.md` created (Channel glossary — tech/pos/both/dev_portal/slack)
- [ ] `PROGRESS.md` Phase 3 rewritten: mark current implementation superseded (not erased), add sub-checkpoints 3a–3e below
- **STOP — Gio review. No code changes before this phase is checked.**

## Phase 3a — Types + alerts module
- [x] `Place` extended (`types`, `business_status`, `block_id`) — additive/optional, non-breaking
- [ ] `NearbySearchResult`, `NearbySearchCandidate`, `ExistingLeadInfo`, `QueueResearchParams` deletion — **deferred**, each deleted in the phase that replaces its sole consumer (3b: filterCriteria's `NearbySearchCandidate`/`ExistingLeadInfo`; 3c: sales-blocks.ts's `NearbySearchResult`; 3d: leadUpsert.ts's `QueueResearchParams`) rather than batched here, to avoid breaking the still-running old system mid-phase
- [x] `AgentAlertChannelSchema` gains `"slack"`
- [x] `packages/zorgo/backend/alerts/` — `channels.ts` (registry, keyed by the existing `AgentAlertChannel` enum, not a new "medium" axis), `dispatchDashboardAlert.ts` (relocated `dispatchAlert`, flattened params), `sendSlackAlert.ts` (bare webhook POST, no SDK), `sendAlert()`
- [x] `agent_alerts.franchise_id` made nullable — migration file written (`supabase/migrations/agent_alerts_franchise_id_optional.sql`), **not yet applied** (manual, via Supabase dashboard — do this before 3c needs it)
- **STOP — review**

## Phase 3b — `@zorgo/backend/sales` + `@zorgo/backend/maps`
- [x] `maps/googlePlaces.ts` (backend) — `getPlaceDetails`, `fetchNearbyRestaurants`. Plain `fetch`, no heavy deps — genuinely shared (main_service preview route + the research worker), stays in `@zorgo/backend`.
- [x] `sales/filterCriteria.ts` — relocated from `universal/lib/sales/` (backend-only caller, was misplaced). Narrowed `classifyCandidate`'s input to `Pick<Place, "place_id"|"name"|"types"|"business_status">` instead of a full `Place` or a duplicate type — reuses the canonical type without forcing fake lat/lng into callers/tests. Test relocated alongside, 15/15 passing.
- [x] **Deviation from the original plan**: `research.ts` does NOT live in `@zorgo/backend/sales/`. It needs `ai` + `@ai-sdk/google` (the two-pass Gemini call), and Gio flagged that adding those to the shared `@zorgo` package.json would bundle AI SDKs into every frontend/RN app that depends on `@zorgo` (POS, kiosk, dev portal), not just the one backend worker that uses them. Matches existing precedent: `resend` is never imported inside `packages/zorgo/backend/`, it stays service-local (agent_service, background_workers, main_service each declare their own). `research.ts` moves to `background_workers/src/sales/research.ts` instead — service-local, deps declared only in `background_workers/package.json`.
- **Also fixed** (blocking, not part of this plan but discovered along the way): Gio's in-progress `utils/` → `lib/` reorg had left `universal/utils/index.ts` re-exporting a deleted `./salesUtils`, `lib/sales/salesUtils.ts` importing `../interfaces` with the wrong relative depth post-move, and `SalesStore.ts` still pointing at the old `utils/salesUtils` path — all three broke the entire `@zorgo/universal` import graph. Fixed at Gio's request; not logged as tech debt since it was mid-edit, not shipped debt.
- **STOP — review**

## Job payload contract (write down before 3c starts — this is what lets main_service and background_workers subagents run without talking to each other)
```
{ placeId, name, address, lat, lng, blockId, batchId, assignedRep, userId, franchiseId }
```
_(Fill in/adjust here if it changes during 3b/3c — keep this block accurate, it's the interface.)_

## Phase 3c — `main_service` + `background_workers` (parallelizable once 3b is reviewed and the contract above is final)
- [x] `MessagingQueues.ELIGIBILITY_RESEARCH` added. Job payload type (`EligibilityResearchJob`) lives in `messagingQueues.ts` itself, right next to the queue it belongs to — not a fragile cross-service relative import (first draft had the worker importing the type straight from `main_service/src/sales/producer.ts`, wrong: separately-deployed services shouldn't import each other's `src/`), and not its own `salesJobs.ts` file either (second draft: Gio caught this — one interface with no second sales job type coming to justify a dedicated file, unlike `marketerRunTypes.ts` which earns its own file with two types across a real fanout→executor pipeline). Also caught in the same pass: the job payload had flattened `Place` into renamed fields (`placeId`, `blockId`, ...) — the exact `QueueResearchParams` duplicate-shape mistake from earlier in this session, recurring in a new file. Fixed to `{ place: Place; batchId; assignedRep; userId; franchiseId }`.
- [x] `main_service/src/sales/producer.ts` — `enqueueEligibilityResearch`, `upsertQueuedLead` private/not exported (single caller, shallow CRUD — see the Phase-3a-era discussion of why this isn't a shared module).
- [x] `main_service/src/routes/sales.ts` replaces `leads.ts` + `sales-blocks.ts` (deleted), GETs included, mounted at `/sales`. Type deletions from Phase 3a now applied here: `NearbySearchResult` gone (route builds `Place` directly).
- [x] `SalesStore.ts` — single-search redirected to `POST /sales/research` (202), `PATCH/GET/DELETE /leads` → `/sales/leads`, `/sales-blocks` → `/sales/blocks`. Also converted every call site to `apiFetch` (Gio's ask, mid-phase) instead of manual `getToken()` + `fetch()` — `apiFetch` already handles base URL, auth header, and auto-generates `x-request-id`, so this wasn't just style: it's the same header `routes/sales.ts` reads as the `batchId` fallback.
- [x] `background_workers/src/workers/salesResearchWorker.ts` — marks `processing`, calls `researchRestaurant`, writes the lead, sends the single-lead alert (`dev_portal` + `slack`), then `fireDigestIfComplete`.
- [x] `background_workers/src/sales/fireDigestIfComplete.ts` — `pg_advisory_xact_lock(hashtext(batchId))` + an atomic `UPDATE sales_blocks ... WHERE status != 'completed' RETURNING id` claim (belt-and-suspenders: the UPDATE alone is race-free, the lock matches what was explicitly agreed). N=10 crop, ≥85 "great fit" threshold (reuses `scoreToLabel`'s band, no new constant), blocks ranked by great-fit count, sent via both channels.
- **Bug fixed along the way, not part of this plan**: `zod` v4 requires `z.record(keySchema, valueSchema)` — `channels.ts` (written in Phase 3a) had the old v3 single-arg form, only surfaced once a second service (`background_workers`) actually typechecked it.
- [ ] **Not yet done**: end-to-end test (single search + a real batch) against a live environment. Typechecks clean in both `main_service` and `background_workers` (zero errors from any file touched this phase — pre-existing unrelated errors in `portal.ts` and `.tsx` email templates confirmed untouched). The Supabase migration from Phase 3a (`agent_alerts.franchise_id` nullable) still needs to be applied manually before this can run for real — dashboard alerts will fail on insert otherwise.
- **STOP — review**

## Phase 3d — agent_service deletions (only after 3c is verified working)
- [ ] `skills/eligibilityResearch/`, `skills/batchResearchDigest/`, `routes/invoke.ts`, `lib/authContext.ts`, `lib/leadUpsert.ts`, `lib/bullmq.ts`, `workers/requestWorker.ts`
- [ ] `bullmq` dependency removed from `package.json`
- [ ] Resend usage + `EligibilityCompletion` template deleted (keep `resend`/`@react-email/render` deps — future channel)
- [ ] `bruno_requests/Agent/Invoke.bru` deleted
- **STOP — review**

## Phase 3e — Docs sync + backlog audit
- [ ] `docs/sales/CONTEXT.md` Digest definition fixed (pg-boss claim is now actually true)
- [ ] ZOR-362 / ZOR-366 retitled and redescribed (plain bullet points of what was actually built, not a split) — deferred from Phase 0 per Gio, done once implementation is real instead of speculative
- [ ] Sweep remaining sales-v3 Linear backlog (ZOR-363, ZOR-364, ZOR-365, ZOR-367, and any others) for references to: the agent_service invoke route, BullMQ, email alerts, the deleted duplicate types — update descriptions/acceptance criteria so nothing describes the old system as current
- [ ] Confirm no doc or ticket anywhere still points at deleted code
- **STOP — review**

## Tech debt sweep (last phase before resuming normal sales-v3 work)
- [ ] Grep repo for stray references to deleted symbols: `upsertLeadForResearch`, `QueueResearchParams`, `NearbySearchResult`, `NearbySearchCandidate`, `ExistingLeadInfo`, `requestQueue`, `/agent/invoke`
- [ ] Check other agent_service skills for the same `franchiseId=0`-style hack the alerts fix was solving for sales — flag (don't fix) if found
- [ ] Note any other instance of the original complaint pattern (thin single-caller wrapper named for the caller instead of the mechanism, duplicate near-identical types) spotted while working through the phases above
- Findings go here for Gio triage (fix now / ticket / accept):
  - _(none yet)_

## We're done
Not yet. Once every box above is checked: say so explicitly here, then this file gets deleted and Phase 4/5 of `PROGRESS.md` (remaining sales-v3 UI work) resumes as normal.
