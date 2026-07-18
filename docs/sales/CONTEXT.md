# Sales

Franchise sales pipeline: researching prospective restaurants for eligibility, tracking them through a pipeline, and (Sales-v3) proactively discovering restaurants to research by area rather than one at a time. Spans `apps/zorgo_dev_portal` (UI), `apps/zorgo_backend/services/main_service` (commit/preview/leads routes), `apps/zorgo_backend/services/background_workers` (research worker + digest), and the `leads`/`sales_blocks` tables. Research is internal-only tooling, not a customer-facing agent skill — it does not live in `agent_service`.

## Language

**Lead**:
A restaurant prospect, one row in `public.leads`. Identified by Google Place ID. Carries pipeline stage, eligibility score, and research metadata.
_Avoid_: Prospect, restaurant (when referring to the DB record specifically)

**Block**:
A fixed ~0.28 sq mi hexagonal area of the map, identified by its H3 (resolution 8) cell ID — see [ADR-0001](../adr/0001-h3-for-sales-blocks.md). A block only gets a database row once it's been queued for research; the ID itself is a pure function of any lat/lng inside it, so "which block is this point in" never requires a lookup. Rendered on `HexGridMap.tsx` via a deck.gl WebGL overlay on top of Google Maps, not native `Polygon` objects — see [ADR-0008](../adr/0008-deckgl-overlay-for-map-rendering.md) for why, and for the visual-encoding/interaction capabilities (density shading, heatmaps, animated/time-scrubbed layers, zoom-dependent hex aggregation) that buys before building Phase 4/5 map UI.
_Avoid_: Cell (the H3 term, used only in code talking to `h3-js` directly), Tile, Area

**Batch**:
The group of leads/blocks queued together by a single commit request (e.g. a drag-select-and-preview-and-commit action, or a single manual restaurant search counting as a batch of one). Identified by `batch_id`, which is not a generated concept of its own — it's the gateway's per-request `x-request-id`, stamped onto every `leads`/`sales_blocks` row created during that request. Only generated at **commit**, never at preview — see [ADR-0002](../adr/0002-batch-id-reuses-request-id.md) and [ADR-0006](../adr/0006-batch-preview-commit-split.md). Commit is owned by main_service, not agent_service — agent_service only performs the per-lead skill invocation. A batch is ephemeral and has no row of its own: it's just a shared `batch_id` value on the `leads`/`sales_blocks` rows created together, nothing more. Completion is a query (are any sibling `leads` for this `batch_id` still non-terminal), not a stored counter — see [ADR-0007](../adr/0007-batch-commit-ownership-and-join.md).
_Avoid_: Run, Job (Job refers specifically to a pg-boss unit of work, not the batch as a whole)

**Digest**:
The one-time notification sent after a batch's research finishes — fires once every sibling lead's `run_status` has reached a terminal state (`completed` or `failed`), never blocks on a single hung job (pg-boss's retry/expiration forces a terminal state), and always reports failure counts. Skipped for a batch of one, which already gets the single-lead alert. Fired by `background_workers` (the same worker that processes each lead's research job), via `fireDigestIfComplete` claiming the batch with a `pg_advisory_xact_lock` + atomic status update so exactly one job fires it, then `sendAlert` (`@zorgo/backend/alerts`) to both `dev_portal` and `slack` channels. Not a skill trigger — pg-boss job completion, not agent_service's Trigger→Alert→Action system. See [ADR-0007](../adr/0007-batch-commit-ownership-and-join.md).
_Avoid_: Summary, Report (those imply something the rep requests; a Digest is pushed automatically)

**Preview**:
A non-mutating dry-run of a block-batch request — runs the restaurant search and reject filter for the selected blocks and returns the candidate list (survivors + rejects with reasons) without writing anything or queuing research. Distinct from **Commit**, the mutating call that actually generates a `batch_id` and starts research for whatever the rep left selected. See [ADR-0006](../adr/0006-batch-preview-commit-split.md).
_Avoid_: Dry run (fine informally, but "Preview"/"Commit" are the paired terms to use consistently)

**Won lead**:
A lead at `pipeline_stage = 'won'`. Distinct from being **onboarded** — a won lead only stops rendering as a lead-layer map marker once it has an explicit `franchise_id`, set manually when it's actually converted into real `franchises`/`locations` rows. A lead can be won and still show on the map as a lead for a while. See [ADR-0003](../adr/0003-lead-location-map-layering.md).
_Avoid_: Customer, Client (those describe the operational entity post-onboarding, i.e. the Location/Franchise, not the lead)

## Example dialogue

> "Why does this restaurant not have a block?"
> "It was added by manual single-restaurant search, not block research — leads aren't required to belong to a block."
> "Can I re-research a block?"
> "Yes — a block ages out and becomes eligible for re-research; see aging rules once resolved."
