---
status: accepted
---

# Batch commit is owned by main_service; batch completion is a query over `leads.run_status`, not BullMQ FlowProducer

ADR-0006 established the preview/commit split but not *which service* commits, or how the batch's child research jobs get joined into one digest. Phase 3 built Commit inside agent_service, writing directly to `leads`/`sales_blocks` and using BullMQ's `FlowProducer` for parent/child batch orchestration — introducing Redis as new infra and giving agent_service a second, undocumented job runtime alongside its existing BullMQ single-invoke queue.

We decided against both. **Ownership**: agent_service is scoped to the Trigger→Alert→Action skill system (see `docs/zorgo_backend/zorgo_agent/agent.md`) — a single LLM eligibility check per lead fits that (already shipped in V2, unchanged). Batch commit (the initial `leads`/`sales_blocks` write, `batch_id` assignment) is Zorgo-internal product logic, not a skill invocation, and belongs where the rest of block/lead reads and writes already live: main_service. Batches are ephemeral and have no row of their own — `batch_id` is just a shared value stamped on the `leads`/`sales_blocks` rows created together at commit; there's nothing to look up beyond those rows.

**Join**: no new table or counter column. `leads.run_status` already tracks each lead's terminal state (`processing` → `completed`/`failed`, set by agent_service's `requestWorker.ts`, unchanged). After each lead's status flips terminal, `requestWorker.ts` counts sibling `leads` rows sharing its `batch_id` still non-terminal; zero remaining means the batch is done, digest fires immediately — regardless of failure count, matching ZOR-366 ("failure is terminal, never blocks digest indefinitely"). Zero new infrastructure — the entire research→join→digest lifecycle after commit stays inside agent_service, using data it already owns and writes.

Open gap, not yet resolved: `requestQueue`'s BullMQ jobs currently have no `attempts`/timeout configured (`bullmq.ts`), so a hung job leaves `run_status` at `processing` indefinitely and the digest never fires. This needs a fix (job-level timeout + limited retries) before this is safe to run against a real batch.

**Digest is a real skill**, not a hand-rolled alert call. `batchResearchDigest` (`skills/batchResearchDigest/`) is registered in `registry.ts` like every other skill — `trigger: {request: true}`, since that's the shape that already carries a `userId` (event-triggered skills don't; they're franchise-scoped, and a digest needs to reach the specific rep who committed the batch). `requestWorker.ts` invokes it directly, in-process, via the same `runSkill` helper it uses for the per-lead `eligibility-research` invocation — not a cross-service call, not the event/cron pipeline.

**Invocation is one route, not two.** `POST /invoke/:skillId` (agent_service) now accepts `targets: [...]` and handles both callers: a browser via the gateway (one target — manual search, re-research) and main_service's commit handler (N targets, direct call, one shared `batch_id`). There is no separate `/internal/invoke-batch` — main_service calls the same route directly, constructing the same `x-zorgo-auth-context` header shape the gateway would (no signature needed, since agent_service already trusts anything reaching it on the private network — see `authContext.ts`).

BullMQ remains agent_service's queue tech for single-lead skill invocation only; it is not the project-wide replacement for pg-boss, and no other service should adopt it without a separate ADR.

## Update: execution location superseded

The ownership and join decisions above still hold — main_service owns commit, completion is still a query over `leads.run_status`, no counter table or FlowProducer. What's superseded is *where the research and digest actually run*.

agent_service's Trigger→Alert→Action skill system is scoped to restaurant-facing notifications (see `docs/zorgo_backend/zorgo_agent/agent.md`) — franchise-scoped, event/cron-triggered, reaching Zorgo Tech/POS users. Sales-v3 research is Zorgo-internal tooling with no franchise, forced through that machinery via a `franchiseId = 0` sentinel and a bespoke `trigger.request` skill type (`eligibility-research`, `batchResearchDigest`) that nothing else in agent_service uses. That mismatch — not the ownership/join design — was the actual problem; see `docs/sales/COURSE_CORRECTION.md` for the full decision trail.

Corrected:
- **Research execution** moves to `background_workers` (pg-boss), matching its existing charter and the `imageProcessingWorker.ts` precedent. `main_service` enqueues via `sales/producer.ts` instead of HTTP-calling agent_service's `/invoke/:skillId`.
- **BullMQ is removed from agent_service entirely** — `requestQueue`, `bullmq.ts`, `requestWorker.ts`, `routes/invoke.ts`, and the two `trigger.request` skills were its only callers, and none of agent_service's other (event/cron-triggered) skills touch it.
- **The digest-fire race** in the old `maybeFireDigest` (unlocked count-then-fire, real under BullMQ's `concurrency: 5` and equally real under pg-boss) is fixed via `pg_advisory_xact_lock(hashtext(batch_id))` around the check in `background_workers/src/sales/fireDigestIfComplete.ts`.
- **The open gap** noted above (no `attempts`/timeout on the BullMQ job) is closed by construction: the pg-boss job is configured with `expireInSeconds: 120`, `retryLimit: 2`, `retryBackoff: true`.
- **Notifications move off email** (Resend) to a Slack + dashboard-alert pair, sent through a new shared `packages/zorgo/backend/alerts/` module — see `docs/notifications/CONTEXT.md`.
- **Portable domain logic** (Places API calls, the Gemini research call, the reject filter) moves out of the skill file into `packages/zorgo/backend/sales/` and `packages/zorgo/backend/maps/`, reusable by both the preview route and the worker without agent_service in between.
