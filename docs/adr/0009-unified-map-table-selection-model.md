# Map and table merge into one select→inspect→research→confirm system

Phase 4/5 (`docs/sales/PROGRESS.md`) originally planned separate marker layers (ZOR-363), a click-to-filter map/table link (ZOR-364), and a standalone drag-select preview screen (ZOR-365/367). Redesigned during grilling into one system: the map's only job is to show, per block, whether it's worth going there and what's already there; the table's only job is to show and act on the restaurants inside whatever's selected. There is no separate preview screen and no marker layer.

## Block coloring: two independent signals, no percentage

A block can be simultaneously "lots of good untapped restaurants left" (go here) and "already converted some" (this pitch works here) — a single blended score or percentage collapses exactly the distinction a sales manager needs. Chosen encoding, rendered as two concentric `H3HexagonLayer` polygons (cheap: reuses the existing primitive, no extrusion, no custom arc geometry):

- **Outer hex — opportunity.** Grey (never scanned) → blue, deepening with the count of unconverted-eligible leads (`pipeline_stage` in `new`/`contacted`/`demoing`) already researched in that block. Gated on "already scanned" — an unscanned block stays grey rather than guessing from raw Places density, since that would cost an API call just to color a hexagon.
- **Inner hex — acquisition.** Green, sized/opacity-scaled by count of `won` leads **or** `locations` rows (joined through `franchises`) whose lat/lng resolve into that block. Locations are included, not just won leads, because a converted franchise can open locations far outside the block its original lead was researched in — block-level "acquired" needs to reflect where the actual restaurants ended up, not just where the deal originated. This retires the separate lead/location marker-layer idea from ADR-0003's original UI plan (the lead/location *data* distinction ADR-0003 defines is unchanged, only its map-rendering was a marker layer, which this replaces with a block signal).
- **Staleness** (`isBlockStale`, already computed) is intentionally left unrendered this pass — `ponytail:` tagged in code. By the time a block goes stale there's time to decide how to show it; not worth a UI slot now.

`GET /sales/blocks` is extended to return these aggregate counts per block alongside existing `status`/`researched_at`/`filter_version`, in the same viewport-scoped call — one round trip, same consumer.

## Selection: click or drag, feeds one selection state

Blocks are selected by click-to-toggle or drag-lasso (both write into the same `Set<string>` of block IDs) — the rest of the system only ever consumes "which blocks are selected," not how the selection was built. Implemented as a thin wrapper (minimal: no new geometry library, `polygonToCells` over the drag rectangle, same as the existing viewport-to-cells logic).

## Table has two states, not a separate preview screen

- **Browse state** (blocks selected, no research in flight): table shows existing `leads` for the selected block IDs, unpaginated (bounded set, same reasoning as `loadBlocks`), tiered `won` → `new`/`contacted`/`demoing` → `lost`, and still ANDs with the existing `pipeline_stage`/`assigned_rep` filters. This same fetch also queries `locations` (joined through `franchises`) whose lat/lng resolve into the selected blocks, merged into the top (acquired) tier alongside won leads — a converted franchise's other locations never had a `leads` row of their own (`franchise_id` gets set, and per ADR-0003 they stop appearing in any lead query), so without this a block that's green purely from locations would show an empty acquired tier despite the hex explaining why it's green. Location rows are a different shape (no `pipeline_stage`/`score`/`run_status` — franchise name + "active customer" is enough) and get a small render branch, not a separate fetch or a separate part of the table.
- **Preview state** (after clicking Research): adds Places survivors (auto-checked — the "empty" tier) on top of the browse-state rows. Existing non-terminal leads become checkable too, unchecked by default — checking one re-queues it via the same commit path (`upsertQueuedLead` already upserts on `place_id`, so this "just works," no backend change). Rejects render in a separate collapsed section with their reason, checkable to override — not merged into the main tiers, since they're the noisiest and least-likely-to-act-on group.

No new confirm UI: the table's existing `rowSelection` + bulk-action bar (currently Re-run/Delete) is reused — in preview state its actions swap to `[Confirm]`, which commits whatever's checked. Row identity switches from `leads.id` to `place_id` for this to work, since ephemeral (not-yet-persisted) candidates only have a `place_id`.

Confirming exits preview state back to browse state but leaves the block selection intact, so realtime lead updates (`subscribeUser`) are visible landing into the block instead of the view resetting.

## FilterStore

`block` becomes a `type: "multi"` axis (reusing the existing comma-joined-string convention `severity`/`source` already use — no new axis type), scoped to how `SalesStore` consumes `FilterStore`, per ADR-0004.
