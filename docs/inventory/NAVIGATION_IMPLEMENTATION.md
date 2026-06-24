# Inventory navigation refactor — implementation plan

Agent-oriented guide for splitting inventory across **franchise** (definition) and **location** (stock) scopes within the account → franchise → location navigation system.

## Goal

Make inventory tracking intuitive under the new nav scopes with **minimal backend/schema changes**. Reuse existing modals, stores, and APIs wherever possible.

**Mental model**

| Scope | Question the user is answering |
|-------|--------------------------------|
| **Franchise** | *What is this component and what goes into it?* |
| **Location** | *What do we have on hand right now?* |

**Location inventory has two operator views** (tabs on one page, not separate sidebar entries):

1. **Ingredients** — raw catalog stock (`location_ingredients`)
2. **Batch prep** — prep-ahead component batch stock (`location_components` where `prep_ahead !== false`)

Fresh-prep components (`prep_ahead === false`) do **not** appear on Batch prep. Their availability is bounded by ingredient stock; orders deduct ingredients directly.

---

## Non-goals (do not implement in this pass)

These were considered and **explicitly deferred** to avoid holes and extra infrastructure:

- Do **not** derive the ingredient list from `component_ingredients` (no tracked/untracked split by recipe).
- Do **not** require opening stock when first linking an ingredient (keep link → 0 → restock in existing modal).
- Do **not** change `ComponentRecipeEditor` to pick from the full Zorgo catalog (keep franchise `ingredients` rows as recipe choices).
- Do **not** change `/inventory/component-ingredients` validation or deduction/forecast/nudging backends.
- Do **not** add schema migrations.

Optional follow-up (out of scope): dismissible banner on Ingredients tab nudging users to link fresh-prep recipe ingredients not yet tracked at this location.

---

## Data model reference (unchanged)

| Layer | Table | Purpose |
|-------|-------|---------|
| Franchise | `components`, `component_ingredients` | Component definitions and recipes |
| Franchise | `ingredients` | Franchise catalog mapping to `zorgo_ingredients` |
| Location | `location_ingredients` | Ingredient stock |
| Location | `location_components` | Batch component stock |

**Existing flows to reuse**

- `linkIngredientToLocation` / `InventoryStore.addIngredientToLocation` — link catalog ingredient, start at 0.
- `trackComponentAtLocation` / `InventoryStore.trackComponentAtLocation` — start tracking a component at a location.
- `AddIngredientModal`, `IngredientModal` — ingredient link + stock UI.
- `AddComponentModal`, `ComponentModal` (+ `ComponentStockSection`) — component track + stock UI.
- `fetchLocationIngredients`, `fetchTrackedComponentIds` — list queries.

**Deduction behavior** (do not change; informs UI filtering)

- `prep_ahead === false` → orders deduct `location_ingredients` only.
- `prep_ahead !== false` → orders deduct `location_components` only (ingredient recipe rows are not deducted on orders).

See `apps/zorgo_backend/api/main_service/src/inventory/deduction.ts`.

---

## Implementation checklist

Work through these in order. Check off each item before considering the task done.

### 1. Sidebar and routing

**File:** `apps/zorgo_site/components/sidebar.tsx`

1. Import `ShelvingUnit` from `lucide-react`.
2. Add a new `menuItems` entry:
   - `title`: `"Inventory"`
   - `icon`: `ShelvingUnit` (**required** — do not use `LeafyGreen` or `Package` for this item)
   - `route`: `"/inventory"`
3. Update `sidebarOrganization`:
   - **Franchise:** remove `"Ingredients"`. Keep `"Components"` (definition only). Order suggestion:
     ```
     Locations, Details, Performance, |, Menu, Components, Catering, |, Promotions, Skills, |, Receipts
     ```
   - **Location:** add `"Inventory"`. Suggestion:
     ```
     Configure Location, Performance, |, Inventory, |, Devices, Tables
     ```
4. Leave legacy `menuItems` entries for `Ingredients` and `Components` in the array if other code imports `menuItems`, but they should **not** appear in either `sidebarOrganization` list. Alternatively remove them from `menuItems` and grep for breakage.

**File:** `apps/zorgo_site/proxy.ts`

5. Add `"/inventory"` to `DASHBOARD_PREFIXES`.
6. Add redirects for legacy routes (preserve bookmarks):
   - `/ingredients` → `/inventory` (or `/inventory?tab=ingredients` if using query tabs)
   - Optionally keep `/components` at franchise scope only; do **not** redirect franchise `/components` to inventory.

**File:** `apps/zorgo_site/components/navbar/navbar.tsx` (if it hides on dashboard routes)

7. Ensure `/inventory` is treated like other dashboard routes if `menuItems` is the source of truth.

---

### 2. New Inventory page (location scope)

**Create:** `apps/zorgo_site/app/(dashboard)/inventory/page.tsx`

Single page with **two tabs** (use existing dashboard tab patterns if available; otherwise simple button/tab state or `?tab=` query param):

| Tab | Label | Content source |
|-----|-------|----------------|
| `ingredients` | Ingredients | Extract/refactor from `apps/zorgo_site/app/(dashboard)/ingredients/page.tsx` |
| `batch-prep` | Batch prep | Extract/refactor from `apps/zorgo_site/app/(dashboard)/components/page.tsx` with filters below |

**Page header**

- Title: `Inventory` (or tab-specific subtitles)
- Require `navScope === "location"` and a valid `selectedLocation`. If missing, show the same empty state pattern as current ingredients page: *"Select a location to manage inventory."*
- When user is in franchise scope and lands on `/inventory`, either redirect to `/locations` or show a prompt to enter a location (match existing app conventions).

**Ingredients tab**

- Move logic from `ingredients/page.tsx` with minimal changes.
- Keep **"Link ingredient"** button → `openAddIngredientModal()`.
- Keep `StockCard` grid + `openIngredientModal`.
- Copy/description: track raw catalog stock at `{selectedLocation.name}`.

**Batch prep tab**

- Show only components where:
  - `component.prep_ahead !== false`, **and**
  - `trackedIds.has(component.id)` for `selectedLocation.location_id`
- Primary CTA: **"Track batch"** (or "Track component") → `openAddComponentModal()` with prep-ahead filter (see step 4).
- `StockCard` for each tracked prep-ahead component → open `ComponentModal` in **stock-only mode** (see step 5).
- Do **not** show fresh-prep components on this tab.
- Do **not** show untracked prep-ahead components in the main grid (only in the track picker). Optional: small empty state linking to track button.

**Tab persistence**

- Prefer URL search param `?tab=ingredients|batch-prep` so redirects from `/ingredients` land on the right tab.

---

### 3. Franchise Components page (definition only)

**File:** `apps/zorgo_site/app/(dashboard)/components/page.tsx`

Strip all location-stock UI:

- Remove `fetchTrackedComponentIds`, `trackedIds`, forecast/analytics for stock cards.
- Remove `StockCard` grid stock display (forecast, `notSetupHint`, etc.).
- Remove **"Track at location"** button and `openAddComponentModal`.
- Keep **"Create component"** → `openComponentModal()`.
- List components grouped by `componentTypes` as today.
- Clicking a component opens `ComponentModal` in **definition mode** (default).

**Copy update**

- Subtitle should describe franchise scope only, e.g. *"Define prep recipes and component types for your menu. Track stock per location under Inventory."*

**Fresh-prep badge**

- Keep visual hint on list rows if useful (`freshPrep` on `StockCard` or a simple badge) so franchise users understand batch vs fresh-prep without stock numbers.

---

### 4. Filter AddComponentModal for Batch prep

**File:** `apps/zorgo_site/app/(dashboard)/components/components/AddComponentModal.tsx`

1. Accept optional prop or modal-store flag, e.g. `prepAheadOnly?: boolean` (wire through `ModalMounter` / `useModalStore` if that is the existing pattern).
2. When `prepAheadOnly` is true, filter `available` to `components.filter(c => c.prep_ahead !== false && !trackedIds.has(c.id))`.
3. Update description copy for batch-prep context.

**File:** `apps/zorgo_site/components/ModalMounter.tsx`

4. Pass `prepAheadOnly: true` when opening from Inventory → Batch prep tab.

`trackComponentAtLocation` has no server-side `prep_ahead` guard — **UI must filter** so fresh-prep components are not trackable as batches.

---

### 5. ComponentModal modes

**File:** `apps/zorgo_site/app/(dashboard)/components/components/ComponentModal.tsx`

Support two modes via modal store payload or prop:

| Mode | Where opened | Show | Hide |
|------|--------------|------|------|
| `definition` (default) | Franchise Components | Name, type, measurement, prep-ahead toggle, `ComponentRecipeEditor` | `ComponentStockSection`, delete-location tracking |
| `stock` | Location Inventory → Batch prep | `ComponentStockSection` only (or stock + read-only name in title) | Definition fields, recipe editor, prep-ahead toggle |

**ComponentStockSection changes**

- Extract to `apps/zorgo_site/components/inventory/ComponentStockSection.tsx` if not already standalone (currently inline in `ComponentModal.tsx`).
- When opened from location inventory (`stock` mode), **lock** location to `LocationStore.selectedLocation` — remove or disable multi-location `Select` so users cannot manage another location's stock from this context.
- Reuse existing restock, correction, waste, units, threshold, and delete-tracking behavior unchanged.

**Franchise definition mode**

- `onDelete` for location tracking should not appear (no location stock context).
- Keep save for component metadata + rely on `ComponentRecipeEditor` for recipe saves.

---

### 6. Legacy routes and file cleanup

1. **`ingredients/page.tsx`:** Replace with a redirect to `/inventory?tab=ingredients` (Next.js `redirect()` in server component or client `useEffect` + `router.replace`).
2. **Do not delete** `ingredients/components/*` — modals stay imported from `ModalMounter`.
3. Grep for hardcoded `/ingredients` and `/components` links in copy or navigation; update inventory links to `/inventory`.

---

### 7. Store and scope guards

**File:** `packages/zorgo/universal/store/LocationStore.ts`

- No changes required unless adding a helper; `navScope`, `enterLocation`, `selectedLocation` already exist.

**Inventory store**

- No changes required for v1.

**Optional guard**

- On franchise `/components`, ignore `selectedLocation` for stock (already removed in step 3).
- On `/inventory`, use `selectedLocation` exclusively; do not fall back to another location silently except where existing pages already do for forecast fetch.

---

## File map (summary)

| Action | Path |
|--------|------|
| Edit | `apps/zorgo_site/components/sidebar.tsx` |
| Edit | `apps/zorgo_site/proxy.ts` |
| Create | `apps/zorgo_site/app/(dashboard)/inventory/page.tsx` |
| Create (optional) | `apps/zorgo_site/app/(dashboard)/inventory/components/IngredientsTab.tsx` |
| Create (optional) | `apps/zorgo_site/app/(dashboard)/inventory/components/BatchPrepTab.tsx` |
| Edit | `apps/zorgo_site/app/(dashboard)/components/page.tsx` |
| Edit | `apps/zorgo_site/app/(dashboard)/components/components/ComponentModal.tsx` |
| Extract | `apps/zorgo_site/components/inventory/ComponentStockSection.tsx` |
| Edit | `apps/zorgo_site/app/(dashboard)/components/components/AddComponentModal.tsx` |
| Edit | `apps/zorgo_site/components/ModalMounter.tsx` |
| Redirect | `apps/zorgo_site/app/(dashboard)/ingredients/page.tsx` |

---

## UI / copy guidelines

- **Inventory** sidebar item uses **`ShelvingUnit`** icon from `lucide-react`.
- **Components** sidebar item keeps **`Package`** at franchise scope.
- Avoid the word "link" in user-facing batch-prep copy; prefer **"Track batch"** / **"Start tracking"**.
- Ingredient tab may keep **"Link ingredient"** (existing) or rename to **"Add to inventory"** — either is fine; do not change `linkIngredientToLocation` behavior.
- Fresh-prep components: explain on franchise Components that stock is managed via **Inventory → Ingredients**, not Batch prep.

---

## Manual test plan

### Navigation

- [ ] Account scope: Franchises, Sales visible; no Inventory.
- [ ] Franchise scope: Components visible; no Ingredients; no Inventory.
- [ ] Location scope: **Inventory** visible with `ShelvingUnit` icon; Components not in sidebar.
- [ ] `/ingredients` redirects to `/inventory?tab=ingredients`.

### Franchise Components

- [ ] Create/edit component, toggle prep-ahead, edit recipe — works.
- [ ] No stock cards, no forecast, no "Track at location" on page.
- [ ] Opening component modal shows definition fields, not stock section.

### Inventory → Ingredients

- [ ] Link ingredient from catalog; starts at 0; modal restock works.
- [ ] Forecast and stock cards behave as before.
- [ ] Delete tracking at location works.

### Inventory → Batch prep

- [ ] Only prep-ahead + tracked components listed.
- [ ] Fresh-prep components never appear.
- [ ] Track batch opens picker with only untracked prep-ahead components.
- [ ] Component modal in stock mode: restock, correction, units, thresholds work.
- [ ] Location locked to current location in stock mode.

### Orders (smoke)

- [ ] Fresh-prep component sale reduces ingredient stock when ingredient is tracked.
- [ ] Prep-ahead component sale reduces batch stock when component is tracked.
- [ ] Untracked items do not error (deduction silently skips — existing behavior).

---

## Architecture diagram

```mermaid
flowchart TB
    subgraph franchise [Franchise scope]
        FC[Components page]
        FC --> Def[Definition modal]
        Def --> Recipe[ComponentRecipeEditor]
    end

    subgraph location [Location scope]
        INV[Inventory page - ShelvingUnit icon]
        INV --> Tab1[Ingredients tab]
        INV --> Tab2[Batch prep tab]
        Tab1 --> AIM[AddIngredientModal]
        Tab1 --> IM[IngredientModal]
        Tab2 --> ACM[AddComponentModal prepAheadOnly]
        Tab2 --> CM[ComponentModal stock mode]
    end

    subgraph data [Data layer - unchanged]
        LI[location_ingredients]
        LC[location_components]
        CI[component_ingredients]
    end

    Tab1 --> LI
    Tab2 --> LC
    Recipe --> CI
```

---

## Success criteria

1. Inventory operations live under **location scope** only, in one **Inventory** page with two tabs.
2. Component **definitions** live under **franchise scope** only, with no stock UI.
3. No backend/schema changes; existing link, track, transaction, and forecast APIs unchanged.
4. Sidebar **Inventory** entry uses **`ShelvingUnit`** from `lucide-react`.
5. Batch prep tab only surfaces prep-ahead tracked components; fresh-prep inventory path is Ingredients tab only.
