# One table, two pages

## What's actually there

`packages/zorgo/universal/components/Table/` is already a TanStack-backed generic table.
It does columns, sorting, client + server filtering, client + server pagination,
row-selection state, bulk actions, row click, loading and empty states, and three
density modes. `OrderTable` already sits on it.

`UserList.tsx` does not. It is 486 lines of hand-rolled CSS grid that reimplements
search, filtering, selection, bulk actions and an empty state — and looks better doing it.

A third table hand-rolls TanStack at `apps/zorgo_dev_portal/app/portal/sales/page.tsx:453`,
under a TODO that already asks for this exact consolidation.

So the problem is not a missing abstraction. The engine is right and the skin is wrong.
`Table/primitives.tsx` is the grime. `UserList` is the design. This plan moves the design
into the primitives and puts UserList on the engine.

## Design direction

The table is an operator's console: scan a roster or a ledger, find the row that needs
attention, act on it or on a batch. Every decision below serves that scan.

### Color

No new tokens. The dashboard's dark neutral stands.

| Role | Value |
|---|---|
| Surface | `bg-lighterBg` (#32323C) — the table is an object on the page, not a hole in it |
| Container edge | `border-white/10` |
| Row rule | `border-white/5` |
| Identity text | `text-white` |
| Data text | `text-white/70` |
| Meta / labels | `text-white/40` |
| Absent value | `text-white/25` (the em-dash) |
| Row tint | hover `bg-white/5`, selected `bg-white/10` |
| Destructive | `text-red-300`, `hover:bg-red-500/10` |

**One channel for row state.** Today three near-identical white washes compete: zebra
striping at `white/[0.02]`, hover at `white/[0.05]`, selection at `white/10`. On a dark
surface those are indistinguishable, so striping actively costs you the ability to see
what is hovered and what is selected. Striping is deleted. The white wash means row
state and nothing else.

Status hues stay quarantined inside cell renderers — the order-status pill, the `Chip`.
Chrome never takes a hue.

### Type

No new families. What changes is discipline.

- Column headers `text-xs uppercase tracking-widest text-white/40`. The wider tracking
  (up from `tracking-wide`) is what makes a header read as a label rather than as content.
- Every numeric or code cell `tabular-nums`; order codes stay `font-mono text-xs`.
- Two tiers per row: the identifying cell is `text-white`, everything beside it falls to
  `text-white/50`. The eye lands on identity first and the row reads left-to-right as
  "who, then what". Columns opt in through their own `cell` renderer — no new prop.

### Structure

One border, everything inside it. `rounded-2xl`, `overflow-hidden`.

```
┌─────────────────────────────────────────────────────┐
│ ⌕ Search users          [Filter · 2]      [+ Invite]│  ← header strip
├─────────────────────────────────────────────────────┤
│ Role: any ▾   Location: any ▾   Reset               │  ← only when open/active
├─────────────────────────────────────────────────────┤
│ ☐  NAME            LOCATION ACCESS       OVERRIDES  │
├─────────────────────────────────────────────────────┤
│ ⌄ OWNER  2 ──────────────────────────────────────── │  ← group, when grouped
│ ☐  ● Casey                All locations         +2  │
│ ☐  ● Dana                 Fillmore, Polk            │
├─────────────────────────────────────────────────────┤
│ Showing 24 of 96                    ‹ Page 1 of 4 › │
└─────────────────────────────────────────────────────┘
```

### Signature: the strip that swaps

The header is one strip with two states in the same place at the same height.

```
browse     │ ⌕ Search orders        [Filter · 1]     [+ New] │
select     │ 3 selected      [Change role ▾] [Revoke] [Clear]│
```

Select a row and the search bar becomes the action bar. Clear the selection and it
becomes the search bar again. No layout shift, no floating panel, no z-index, nothing
that overlaps the page. The controls are always where your eye already is.

This replaces the current `BulkBar`, which is `fixed bottom-6 left-1/2 z-50` — detached
from the table it belongs to and covering whatever is under it. That is the one
opinionated cut in this plan and the thing the component gets remembered by.

### Removed

Chanel's rule: three density modes are ceremony. `spacious` (`px-6 py-4`) is cavernous
and `default` is the only one anyone reaches for on purpose. The union stays for source
compatibility — `Timeline` passes `compact`, `OrderTable` passes `spacious` — but the
values retune so `spacious` and `default` converge. Nobody's call site changes.

### Motion

`transition-colors` on interactive surfaces and a rotating disclosure chevron. Nothing
else. Row entrance animations would re-fire on every page change, which is exactly the
moment the operator is trying to read. Color-only transitions are already
reduced-motion safe.

---

## Phase 1 — Reskin the primitives

`packages/zorgo/universal/components/Table/primitives.tsx`

- `TableContainer` → `rounded-2xl border-white/10 bg-lighterBg`.
- `TableRow` → drop the `index` prop and striping; hover and selected tint only; keep `group`.
- `TableHeader` → `tracking-widest`; sort arrows become iconoir `NavArrowUp`/`NavArrowDown`
  (already a dependency) instead of the literal `↑` / `↓` characters, revealed on hover
  for sortable-but-unsorted columns.
- `Pagination` → inline footer: "Showing X of Y" on the left, pager on the right, one
  `border-t border-white/10` line.
- **New** `TableToolbar` — the swapping strip.
- **New** `FilterChips` — the select-chip row, lifted from UserList's `CHIP` treatment.
- `BulkBar` stays exported and untouched. `sales/page.tsx` imports it directly and is
  out of scope; changing it would alter a page this pass is not migrating. Mark it
  deprecated pointing at the sales-page TODO.

## Phase 2 — Fill the capability gaps

`Table/Table.tsx`, `Table/types.ts`

Four things UserList has that the base lacks:

1. **Selection column.** Auto-injected when any action has `allowBulk`. Uses the existing
   `Table/Checkbox.tsx` — which is already nicer than UserList's native
   `<input type="checkbox" accent-white>`, so the port is an upgrade. Header checkbox
   carries the indeterminate state.
2. **`enableRowSelection?: (row: T) => boolean`** — UserList's `canActOn`. An ineligible
   row gets a *disabled* checkbox, never a missing one; the column stays aligned and the
   operator can see that the row exists and is not theirs to touch.
3. **`toolbar?: { search?, filters?, primaryAction? }`** — drives the strip.
4. **`groupBy?: (row: T) => string` + `groupOrder?: string[]`** — collapsible sections
   with a per-group count. Rows outside `groupOrder` fall into a trailing bucket rather
   than vanishing. Orders won't use it; users will.

Plus `getRowId` so a selection survives a page change.

**Invariant to preserve.** UserList derives its selection against currently-visible rows,
so narrowing a filter drops the rows it hides and a bulk action can never reach someone
the operator can no longer see. That is a safety property, not a detail. It moves into
the base and gets a test.

**Tests** — `Table/Table.test.ts`
- selection ∩ filter: narrow the filter, assert the hidden row leaves the selection
- `enableRowSelection` false → row is not selectable via select-all
- `groupBy` with a value outside `groupOrder` → lands in the trailing bucket, not dropped
- server pagination (`pagination` present) vs client — page count and the prev/next branch

## Phase 3 — Port UserList, repoint OrderTable

**UserList** becomes columns plus config, roughly 120 lines. Role grouping via `groupBy`,
the role/location selects via `toolbar.filters`, revoke and change-role as bulk `Action`s
— change-role uses the `render` escape hatch that `Action` already has for controls that
need a dropdown rather than a click. Its public props stay byte-identical so neither call
site (`zorgo_site` users page, `dev_portal` settings page) is touched.

**OrderTable** takes `onRowClick` from its caller instead of opening the modal.
`zorgo_site` orders and performance pages pass `router.push(\`/order/${o.order_id}\`)`.

Then delete: `OrderTable/OrderPreviewModal.tsx`, the `ORDER_PREVIEW_MODAL` entry in both
`ModalMounter.tsx` files, and the export in `OrderTable/index.ts`.

**Tests** — `UserList.test.ts`
- the location filter's real branch: a grant with no `location_ids` reaches every
  location, so it survives any location filter rather than being narrowed out
- `canActOn` false → no checkbox, excluded from select-all
- role filter falls back to `portal_role` before `role`

## Phase 4 — Promote the metric renderers

Move `apps/zorgo_site/app/(dashboard)/performance/components/metricTypes/` →
`packages/zorgo/universal/components/Metric/`.

This sits **next to** `Table`, not inside it. Table renders rows; Metric renders charts;
a page picks one. `useMetric(params)` already carries `startDate`, `endDate`, `groupSize`,
`comparison`, `timezone`, `page`, `pageSize` — the time-range and data-shape props a chart
view needs already exist, and `MetricResponse.kind` already discriminates
timeseries / multi_timeseries / table / scalar / funnel. A chart branch inside `Table`
would be a second, competing system.

Why it belongs in this pass: `TableSummary` and `TableDetail` render metric tables with
their own styling. After the reskin they would sit on the performance page looking
unlike the orders table two cards below them.

Blockers to clear first: these files import `@/lib/utils` (`cn`) and `@/lib/devMetricsUi`,
both app-local. Resolve before the move.

Recharts stays; `chart.js` and `react-chartjs-2` are dropped. Recharts has four real
consumers (`TimeseriesDetail`, `MultiTimeseriesDetail`, `BulkDiscountCurveChart`,
`ui/chart.tsx`); chart.js has none. Recharts is SVG and slows in the thousands of points,
but metric data is day-bucketed — dozens to hundreds. Canvas rendering is a real
evaluation to run against a real requirement, not a dependency to hold as a bookmark.

### The destination

The performance page becomes one component: cycle the metric, cycle the time period,
render whatever comes back. Most of it exists already —

- `MetricDetail` (`metricTypes/detail/index.tsx`) already switches on `result.kind`
- `DASHBOARD_CARDS` (`dashboardCards.ts`) is already the catalog with labels, formats
  and aggregates — the cycler's option list
- `DashboardFilters` already owns the time range and its presets

so Phase 4 is: promote those out of `zorgo_site`, then assemble. This is also what
settles Metric sitting *beside* Table rather than as a mode inside it — the thing that
cycles is a shell that picks between the two renderers.

---

## Open questions

Resolved:

1. **dev_portal order rows go non-clickable** with the modal gone. Accepted; dealt with
   later when the portal gets a route.
2. **dev_portal is not a consideration** in this pass. `Timeline` inherits the reskin;
   that's fine and no work is owed to it.
3. **chart.js dropped**, recharts kept — see Phase 4.

Still open:

4. **Sales page stays hand-rolled**, keeping its TODO. Its drag-select and inline
   editable cells are the two features the base still won't have; they're the natural
   Phase 5.
