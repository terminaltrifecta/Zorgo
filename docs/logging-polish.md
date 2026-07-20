# Logging Polish

Fixes and completions for the logging/dev-portal system post-audit. Items are ordered by execution priority within each section.

---

## P0 — Blockers

### 1. Fix `API_BASE_URL` dead code
**File:** `packages/zorgo/universal/constants.ts:18`

The assignment is broken — the ternary is a free-floating expression, not an assignment. Every `apiFetch` call targets `http://localhost:4000` in all environments.

```ts
// BEFORE (broken):
export const API_BASE_URL = "http://localhost:4000";
    process.env.NODE_ENV === "production"
        ? "https://api.zorgotech.com"
        : "https://staging.zorgo.ai";

// AFTER:
export const API_BASE_URL = process.env.NODE_ENV === "production"
    ? "https://api.zorgotech.com"
    : "https://staging.zorgo.ai";
```

---

### 2. Website page — ship the Timeline
**File:** `apps/zorgo_dev_portal/app/portal/website/page.tsx`

Replace the "Session list lands here in Pass 5" stub with the same Timeline pattern as the backend page, filtered to `source: ["restaurant_site", "zorgo_site"]`. FilterBar axes: `["severity", "search", "franchise", "time"]`.

Add a `// ponytail: full session analytics (page views, conversion funnels) intended here; needs metrics integration` comment so the intent is preserved.

The `website_metrics` infrastructure for conversion funnels already exists in `apps/zorgo_backend/services/main_service/src/metrics/queries/website/conversionMetrics.ts` — it's purely a frontend integration task when we're ready.

---

### 3. Fix `FilterBar.tsx` type unsafety
**File:** `apps/zorgo_dev_portal/components/filter/FilterBar.tsx:49`

`enrichedAxes[key]` is typed as `FilterAxis | undefined` but `FilterChip` requires `FilterAxis`. Add a non-null assertion or guard.

```ts
// Quick fix — acceptable since keys are always valid AXES keys:
.map((k) => enrichedAxes[k]!)
.filter((a): a is FilterAxis => a != null);
```

---

## P1 — Data Correctness

### 4. Trace page `pageSize` exceeds backend max
**File:** `apps/zorgo_dev_portal/app/portal/trace/[requestId]/page.tsx:29`

Change `pageSize: 500` → `pageSize: 200`. Backend enforces `.max(200)`, so 500 silently truncates to 200 anyway; making it explicit removes the confusion.

---

### 5. Add `location` to Devices FilterBar axes
**File:** `apps/zorgo_dev_portal/app/portal/devices/page.tsx:68`

The devices fetch already uses `values.location` to filter by `locationId`, but `"location"` is not in the FilterBar axes — the filter is unreachable. The `location` axis is already defined in `AXES` and enriched from `LocationStore` in `FilterBar`.

```tsx
// BEFORE:
<FilterBar axes={["franchise", "platform", "status"]} />

// AFTER:
<FilterBar axes={["franchise", "location", "platform", "status"]} />
```

---

## P2 — Navigation

### 6. Add Developer sub-nav strip
**File:** `apps/zorgo_dev_portal/app/portal/layout.tsx`

Add a second pill row beneath the main header, rendered only when `pathname.startsWith("/portal")` and `!pathname.startsWith("/portal/sales")`. Same pill style as the existing `NAV_ITEMS` links but smaller.

Items: `Overview → /portal`, `Devices → /portal/devices`, `Backend → /portal/backend`, `Website → /portal/website`.

Active state: exact match for Overview (`pathname === "/portal"`), startsWith for the others.

Also fix the `LogOut` import: swap `lucide-react` for `iconoir-react` (`import { LogOut } from "iconoir-react"`).

---

## P3 — Feature Completions

### 7. CommandPalette research query handoff
**File:** `apps/zorgo_dev_portal/components/CommandPalette.tsx:200`

Pass the query as a URL param when navigating, and read it on the sales page to pre-fill the existing research input.

```ts
// BEFORE:
router.push("/portal/sales");

// AFTER:
router.push(`/portal/sales?q=${encodeURIComponent(q)}`);
```

Sales page reads `useSearchParams()` to detect `q` on mount and pre-fill / auto-trigger the research input.

---

### 8. BullMQ worker graceful shutdown
**File:** `apps/zorgo_backend/services/background_workers` — find the worker instantiation

Add `process.on("SIGTERM", () => void worker.close())` so in-flight event inserts are not abandoned mid-write on deploy/restart.

---

## Won't fix (this pass)

| Item | Reason |
|---|---|
| FilterStore singleton leaks values across pages | User accepted — power users clear chips manually |
| `Platform`/`Status`/`Device` type duplicates in devices page | Pre-existing, low risk |
| Tailwind arbitrary values (9 locations) | Design decisions, not bugs |
| Overview histogram `from/to` frozen at mount | Backend silently ignores `franchiseId` when `deviceId` present; and frozen 24h window is intentional semantics |
| Device detail `franchiseId: "1"` hardcode | Backend nulls it out when `deviceId` is set — harmless |
