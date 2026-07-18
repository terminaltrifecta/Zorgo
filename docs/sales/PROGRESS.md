# Sales-v3 review checkpoints

Batched by blast radius, not by ticket order — see [[feedback_review_checkpoints]]. Check off a phase only after Gio has reviewed it, not just when the code lands. Implementation details belong here, not in `CONTEXT.md` (that file stays a pure glossary).

- [x] **Phase 1 — Backend read path** (ZOR-358 block aging/staleness, ZOR-360 preview endpoint). Non-mutating: no DB writes, no jobs fired. Lowest risk, but it's the foundation ZOR-362 builds on.
- [x] **Phase 2 — Map hex overlay** (ZOR-361). Pure UI, independent of the backend chain. Best reviewed live in a browser, not just as a diff.
- [ ] **Phase 3 — Mutating backend** (ZOR-362 commit endpoint, ZOR-366 digest job). First real DB writes, first BullMQ jobs, first place-research spend actually gets triggered. Highest-risk backend phase — flagged regardless of cadence.
- [ ] **Phase 4 — Remaining UI layers** (ZOR-363 lead/location marker layers, ZOR-364 click-block-to-filter). Additive on top of ZOR-361, lower risk, batches cleanly.
- [ ] **Phase 5 — Final wiring** (ZOR-365 drag-select → preview screen, ZOR-367 wire commit action). Where the UI actually triggers the mutating commit endpoint — a rep can fire real spend from here. Highest overall risk; already flagged HITL/visual-review in Linear.
