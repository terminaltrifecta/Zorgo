# Order Table Plan

## Goal

Build a generic `Table<T>` component that covers the order list, event list, sales list, and device list without going backwards when porting each. The order list is the first implementor.

---

## Decisions

### Filter state
A single typed record — keys are column ids, `"search"` is the reserved global filter key. Null = unset. No raw TanStack types exposed.

```ts
type TableFilter<K extends string> = Partial<Record<K | "search", string | null>>
```

The table owns filter state internally when the consumer passes a `filter` prop. Controlled externally (e.g. sales driven by FilterStore) by keeping the filter in the parent and passing it down.

### Actions
One `actions` array. Each action declares `allowBulk` to opt into the bulk bar. Handler always receives `T[]` — single-row context wraps in an array. Row hover renders all actions; bulk bar renders only `allowBulk: true` ones.

```ts
type Action<T> = {
  key: string
  icon: React.ElementType
  label: string
  handler: (rows: T[]) => void
  allowBulk?: boolean
}
```

### Compact mode
No `renderCompactRow` escape hatch. Compact mode renders column `cell` definitions in a horizontal strip with no `<thead>`. If a column shouldn't appear in compact, don't include it in the compact column definition — the consumer controls what columns exist, the table controls how they're laid out.

### Pagination
Omit `pagination` prop → client-side, table manages internally.
Pass `pagination` → server-side, consumer owns page state.

---

## Component API

```ts
type TableProps<T> = {
  data: T[]
  columns: ColumnDef<T>[]
  mode: "compact" | "default" | "spacious"

  filter?: TableFilter<string>
  searchPlaceholder?: string

  pagination?: {
    page: number
    pageSize: number
    total: number
    onPageChange: (page: number) => void
  }

  onRowClick?: (row: T) => void
  actions?: Action<T>[]

  loading?: boolean
  emptyState?: React.ReactNode
}
```

---

## Placement

| Artifact | Location |
|---|---|
| `Table<T>` component + primitives | `packages/zorgo/universal/components/Table/` |
| `TableFilter` type + `Action` type | `packages/zorgo/universal/components/Table/types.ts` |
| `getEventDisplay()` generic utility | `packages/zorgo/universal/log/eventDisplay.ts` |
| `OrderTable` component | `packages/zorgo/universal/components/OrderTable/` |
| `OrderPreviewModal` | `packages/zorgo/universal/components/OrderTable/OrderPreviewModal.tsx` |
| `DetailedOrder` type | `packages/zorgo/universal/interfaces.ts` |
| `/orders/:orderId/detail` endpoint | `apps/zorgo_backend/services/main_service/src/routes/orders.ts` |

---

## Milestones

### 1. `getEventDisplay` utility
Generic humanizer in `packages/zorgo/universal/log/eventDisplay.ts`. Fallback: humanize `event_name` string (last segment, underscores → spaces), default gray. No order-specific knowledge here.

### 2. `DetailedOrder` type + backend endpoint
Extend `Order` with `events: EventRow[]` in `interfaces.ts`.

Add `GET /orders/:orderId/detail` to `orders.ts`:
- Fetches order + all events where `payload->>'orderId' = orderId`, ordered by `created_at ASC`
- Auth: device or dashboard token
- Returns `{ order: DetailedOrder }`

### 3. Table primitives + `Table<T>` component
Build in `packages/zorgo/universal/components/Table/`:

**Primitives** (used by Table internally and available standalone):
- `TableContainer` — border, rounded, overflow-hidden shell
- `TableHeader` — `<th>` with sort indicator slot, density-aware padding
- `TableRow` — `<tr>` with hover state, density-aware padding, optional onClick
- `TableCell` — `<td>` with density-aware padding
- `Pagination` — prev/next/page counter, works for both server and client mode
- `BulkBar` — fixed bottom bar, shows when selection > 0
- `EmptyState` — "no results" block

**`Table<T>`** wires TanStack (`useReactTable`) internally. Three mode shells:
- `compact` — `<ul>` style, no headers, cells rendered in a horizontal strip per row
- `default` — standard `<table>` with moderate density
- `spacious` — standard `<table>` with generous padding, larger row height

### 4. `OrderPreviewModal` + event timeline
Lives alongside `OrderTable`. Opens on row click, fetches `DetailedOrder` lazily.

Two sections:
1. **Event timeline** — maps `events` array through `getEventDisplay()` for generic fallback, then through an order-specific `ORDER_EVENT_DISPLAY` registry (colocated in this component) for known events. Renders Resend-style: icons on a horizontal track, label + timestamp below each.
2. **Receipt** — renders existing `<Receipt>` component with the fetched order data.

The `ORDER_EVENT_DISPLAY` registry is the only place order-specific event display config lives. Adding a new order lifecycle event = one line here.

### 5. `OrderTable` component
Wraps `Table<T>` in spacious mode with:
- Order-specific columns (customer name, total, method badge, time placed, status chip)
- `onRowClick` → opens `OrderPreviewModal`
- Server-side pagination prop
- Search filter on customer name

### 6. Wire into apps
- **zorgo_site**: delete `PastOrders.tsx`, replace with `<OrderTable>` in the performance page
- **zorgo_dev_portal**: flesh out `ModalMounter` stub to render `OrderPreviewModal`, add `<OrderTable>` to overview page
- **Sales + devices**: port existing tables to `Table<T>` (separate task, but Table API is designed to support them without changes)
