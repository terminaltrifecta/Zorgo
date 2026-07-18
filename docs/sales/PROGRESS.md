# Sales-v3 review checkpoints

Batched by blast radius, not by ticket order — see [[feedback_review_checkpoints]]. Check off a phase only after Gio has reviewed it, not just when the code lands. Implementation details belong here, not in `CONTEXT.md` (that file stays a pure glossary).

- [x] **Phase 1 — Backend read path** (ZOR-358 block aging/staleness, ZOR-360 preview endpoint). Non-mutating: no DB writes, no jobs fired. Lowest risk, but it's the foundation ZOR-362 builds on.
- [x] **Phase 2 — Map hex overlay** (ZOR-361). Pure UI, independent of the backend chain. Best reviewed live in a browser, not just as a diff.
- [x] **Phase 3 — Mutating backend** (ZOR-362 commit endpoint, ZOR-366 digest job). First real DB writes, first async jobs, first place-research spend actually gets triggered. Highest-risk backend phase — flagged regardless of cadence.

  **Superseded, second course correction — now landed.** The first pass (see [ADR-0007](../adr/0007-batch-commit-ownership-and-join.md)'s original body) put commit ownership and batch orchestration in the wrong place; that was fixed. A second problem then emerged during Phase 3 implementation: research execution itself was forced through agent_service's restaurant-facing Trigger→Alert→Action skill system (franchise-scoped, `franchiseId = 0` sentinel for an internal tool, a bespoke BullMQ queue nothing else used) rather than the plain service architecture the rest of the backend already follows. See [ADR-0007's "Update" section](../adr/0007-batch-commit-ownership-and-join.md#update-execution-location-superseded) for the corrected design. `COURSE_CORRECTION.md` (the phase-by-phase execution ledger) has been deleted now that this landed and was reviewed — the facts below are the permanent record. Nothing from the original "Implemented, awaiting review" list survives except the ownership/join *decisions*, which are unchanged.

  - [x] 3a — Types + alerts module (`Place` consolidation, `packages/zorgo/backend/alerts/`, `agent_alerts.franchise_id` nullable)
  - [x] 3b — `packages/zorgo/backend/sales/` + `packages/zorgo/backend/maps/` (research, reject-filter, Places client)
  - [x] 3c — `main_service` (`sales/producer.ts`, `routes/sales.ts`) + `background_workers` (`salesResearchWorker.ts`, `fireDigestIfComplete.ts`)
  - [x] 3d — agent_service deletions (skill system, BullMQ, invoke route)
  - [x] 3e — Docs sync + Linear backlog audit
- [ ] **Phase 4 — Remaining UI layers** (ZOR-363 lead/location marker layers, ZOR-364 click-block-to-filter). Additive on top of ZOR-361, lower risk, batches cleanly.
- [ ] **Phase 5 — Final wiring** (ZOR-365 drag-select → preview screen, ZOR-367 wire commit action). Where the UI actually triggers the mutating commit endpoint — a rep can fire real spend from here. Highest overall risk; already flagged HITL/visual-review in Linear.
