# Inventory navigation refactor — implementation plan

Agent-oriented guide for splitting inventory across **franchise** (definition) and **location** (stock) scopes within the account → franchise → location navigation system.

## Goal

Make inventory tracking intuitive under the new nav scopes with **minimal backend/schema changes**. Reuse existing modals, stores, and APIs wherever possible.

**Mental model**

| Scope | Question the user is answering |
|-------|--------------------------------|
| **Franchise** | *What is this component and what goes into it?* |
| **Location** | *What do we have on hand right now?* |

**Location inventory is two separate sidebar pages** (not tabs on one page):

| Page | Sidebar label | Icon | Route |
|------|---------------|------|-------|
| Ingredient stock | **Ingredient Inventory** | `ShelvingUnit` | `/ingredient-inventory` |
| Batch component stock | **Batch Prep** | `CookingPot` | `/batch-prep` |

Fresh-prep components (`prep_ahead === false`) do **not** appear on Batch Prep. Their availability is bounded by ingredient stock; orders deduct ingredients directly.

---

## Non-goals (do not implement in this pass)

These were considered and **explicitly deferred** to avoid holes and extra infrastructure:

- Do **not** derive the ingredient list from `component_ingredients` (no tracked/untracked split by recipe).
- Do **not** require opening stock when first linking an ingredient (keep link → 0 → restock in existing modal).
- Do **not** change `ComponentRecipeEditor` to pick from the full Zorgo catalog (keep franchise `ingredients` rows as recipe choices).
- Do **not** change `/inventory/component-ingredients` validation or deduction/forecast/nudging backends.
- Do **not** add schema migrations.
- Do **not** use a single tabbed Inventory page or modal `mode` props.

Optional follow-up (out of scope): dismissible banner on Ingredient Inventory nudging users to link fresh-prep recipe ingredients not yet tracked at this location.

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
- `AddComponentModal` — component track picker.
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

1. Import `ShelvingUnit` and `CookingPot` from `lucide-react`.
2. Add two new `menuItems` entries:
   - `title`: `"Ingredient Inventory"`, `icon`: `ShelvingUnit`, `route`: `"/ingredient-inventory"`
   - `title`: `"Batch Prep"`, `icon`: `CookingPot`, `route`: `"/batch-prep"`
3. Update `sidebarOrganization`:
   - **Franchise:** remove `"Ingredients"`. Keep `"Components"` (definition only). Order suggestion:
     ```
     Locations, Details, Performance, |, Menu, Components, Catering, |, Promotions, Skills, |, Receipts
     ```
   - **Location:** add `"Ingredient Inventory"` and `"Batch Prep"`. Suggestion:
     ```
     Configure Location, Performance, |, Ingredient Inventory, Batch Prep, |, Devices, Tables
     ```
4. Remove `"Ingredients"` from franchise `sidebarOrganization`. The legacy `menuItems` entry for `Ingredients` (`/ingredients`) can remain for redirect compatibility or be removed after grep — it must **not** appear in franchise nav.

**File:** `apps/zorgo_site/middleware.ts`

5. Add `"/ingredient-inventory"` and `"/batch-prep"` to `DASHBOARD_PREFIXES`.
6. Add redirects for legacy routes (preserve bookmarks):
   - `/ingredients` → `/ingredient-inventory`
   - Do **not** redirect franchise `/components` to batch prep.

**File:** `apps/zorgo_site/components/navbar/navbar.tsx` (if it hides on dashboard routes)

7. Ensure new routes are treated like other dashboard routes if `menuItems` is the source of truth.

---

### 2. Ingredient Inventory page (location scope)

**Create:** `apps/zorgo_site/app/(dashboard)/ingredient-inventory/page.tsx`

- Move/refactor logic from `apps/zorgo_site/app/(dashboard)/ingredients/page.tsx` with minimal changes.
- Page title: **Ingredient Inventory**
- Require a valid `selectedLocation` (`location_id > 0`). If missing, show empty state: *"Select a location to manage ingredient inventory."*
- Keep **"Link ingredient"** button → `openAddIngredientModal()`.
- Keep `StockCard` grid + `openIngredientModal`.
- Copy: track raw catalog stock at `{selectedLocation.name}`.

**File:** `apps/zorgo_site/app/(dashboard)/ingredients/page.tsx`

- Replace with redirect to `/ingredient-inventory`.

---

### 3. Batch Prep page (location scope)

**Create:** `apps/zorgo_site/app/(dashboard)/batch-prep/page.tsx`

- Extract batch-stock grid logic from current `components/page.tsx` (tracked prep-ahead components only).
- Page title: **Batch Prep**
- Require valid `selectedLocation`; same empty-state pattern as Ingredient Inventory.
- Show only components where:
  - `component.prep_ahead !== false`, **and**
  - `trackedIds.has(component.id)` for `selectedLocation.location_id`
- Primary CTA: **"Track batch"** → `openAddComponentModal({ prepAheadOnly: true })`.
- `StockCard` for each tracked prep-ahead component → `openComponentStockModal(component)` (see step 5).
- Do **not** show fresh-prep components on this page.
- Do **not** show untracked prep-ahead components in the main grid (only in the track picker).

---

### 4. Franchise Components page (definition only)

**File:** `apps/zorgo_site/app/(dashboard)/components/page.tsx`

Strip all location-stock UI:

- Remove `fetchTrackedComponentIds`, `trackedIds`, forecast/analytics for stock cards.
- Remove `StockCard` grid stock display (forecast, `notSetupHint`, etc.).
- Remove **"Track at location"** button and `openAddComponentModal`.
- Keep **"Create component"** → `openComponentModal()` (definition modal).
- List components grouped by `componentTypes` as today (simple list rows or cards without stock).
- Clicking a component opens the **definition modal** only.

**Copy update**

- Subtitle: *"Define prep recipes and component types for your menu. Track ingredient stock under Ingredient Inventory and batch stock under Batch Prep."*

**Fresh-prep badge**

- Keep visual hint on list rows if useful so franchise users understand batch vs fresh-prep without stock numbers.

---

### 5. Two component modals (no modes)

Split the current combined `ComponentModal` into two independent modals registered in `ModalMounter`.

#### A. `ComponentDefinitionModal` (franchise)

**File:** `apps/zorgo_site/app/(dashboard)/components/components/ComponentDefinitionModal.tsx`

- Refactor from current `ComponentModal.tsx` **definition fields only**:
  - Name, type, measurement, prep-ahead toggle, `ComponentRecipeEditor`
- **Remove** `ComponentStockSection`, location delete-tracking (`handleDelete` for `location_components`), and all stock UI.
- `openComponentModal(component?)` continues to open this modal (backward-compatible helper name).

#### B. `ComponentStockModal` (location / Batch Prep)

**File:** `apps/zorgo_site/app/(dashboard)/batch-prep/components/ComponentStockModal.tsx`  
(or `apps/zorgo_site/components/inventory/ComponentStockModal.tsx` if shared)

- Extract `ComponentStockSection` from `ComponentModal.tsx` into `apps/zorgo_site/components/inventory/ComponentStockSection.tsx`.
- New modal wraps `ComponentStockSection` with:
  - Title: component name (read-only)
  - `lockLocation={true}` — no multi-location `Select`; always use `LocationStore.selectedLocation`
  - Delete tracking at current location (move `handleDelete` logic here)
  - Restock, correction, waste, units, threshold — unchanged behavior
- `openComponentStockModal(component: Component)` opens this modal from Batch Prep page only.

**File:** `apps/zorgo_site/components/ModalMounter.tsx`

```ts
COMPONENT_DEFINITION_MODAL: ComponentDefinitionModal,
COMPONENT_STOCK_MODAL: ComponentStockModal,
```

- `openComponentModal` → `COMPONENT_DEFINITION_MODAL`
- `openComponentStockModal` → `COMPONENT_STOCK_MODAL`
- Delete or gut the old monolithic `ComponentModal.tsx` once both modals exist.

---

### 6. Filter AddComponentModal for Batch Prep

**File:** `apps/zorgo_site/app/(dashboard)/components/components/AddComponentModal.tsx`

1. Accept optional prop via modal store: `prepAheadOnly?: boolean`.
2. When `prepAheadOnly` is true, filter `available` to `components.filter(c => c.prep_ahead !== false && !trackedIds.has(c.id))`.
3. Update description copy for batch-prep context.

**File:** `apps/zorgo_site/components/ModalMounter.tsx`

4. `openAddComponentModal({ prepAheadOnly?: boolean })` passes flag through modal props.

`trackComponentAtLocation` has no server-side `prep_ahead` guard — **UI must filter** so fresh-prep components are not trackable as batches.

---

### 7. Legacy routes and file cleanup

1. **`ingredients/page.tsx`:** Redirect to `/ingredient-inventory`.
2. **Do not delete** `ingredients/components/*` — modals stay imported from `ModalMounter`.
3. Grep for hardcoded `/ingredients` links; update to `/ingredient-inventory`.
4. Update `ComponentRecipeEditor` / fresh-prep copy to reference **Ingredient Inventory** and **Batch Prep** (not a single Inventory page or Ingredients page).
5. **Do not create** `app/(dashboard)/inventory/` tabbed page.

---

### 8. Store and scope guards

**File:** `packages/zorgo/universal/store/LocationStore.ts`

- No changes required unless adding a helper; `navScope`, `enterLocation`, `selectedLocation` already exist.

**Inventory store**

- No changes required for v1.

**Scope guards**

- Franchise `/components`: ignore `selectedLocation` for stock (already removed in step 4).
- `/ingredient-inventory` and `/batch-prep`: use `selectedLocation` exclusively for data fetch and modals.

---

## File map (summary)

| Action | Path |
|--------|------|
| Edit | `apps/zorgo_site/components/sidebar.tsx` |
| Edit | `apps/zorgo_site/middleware.ts` |
| Create | `apps/zorgo_site/app/(dashboard)/ingredient-inventory/page.tsx` |
| Create | `apps/zorgo_site/app/(dashboard)/batch-prep/page.tsx` |
| Create | `apps/zorgo_site/app/(dashboard)/batch-prep/components/ComponentStockModal.tsx` |
| Edit | `apps/zorgo_site/app/(dashboard)/components/page.tsx` |
| Create | `apps/zorgo_site/app/(dashboard)/components/components/ComponentDefinitionModal.tsx` |
| Delete/replace | `apps/zorgo_site/app/(dashboard)/components/components/ComponentModal.tsx` |
| Extract | `apps/zorgo_site/components/inventory/ComponentStockSection.tsx` |
| Edit | `apps/zorgo_site/app/(dashboard)/components/components/AddComponentModal.tsx` |
| Edit | `apps/zorgo_site/components/ModalMounter.tsx` |
| Redirect | `apps/zorgo_site/app/(dashboard)/ingredients/page.tsx` |

---

## UI / copy guidelines

- **Ingredient Inventory** sidebar item uses **`ShelvingUnit`** from `lucide-react`.
- **Batch Prep** sidebar item uses **`CookingPot`** from `lucide-react`.
- **Components** sidebar item keeps **`Package`** at franchise scope.
- Avoid the word "link" in user-facing batch-prep copy; prefer **"Track batch"** / **"Start tracking"**.
- Ingredient page may keep **"Link ingredient"** (existing) or rename to **"Add to inventory"** — either is fine; do not change `linkIngredientToLocation` behavior.
- Fresh-prep components: explain on franchise Components that stock is managed via **Ingredient Inventory**, not Batch Prep.

---

## Manual test plan

### Navigation

- [ ] Account scope: Franchises, Sales visible; no Ingredient Inventory or Batch Prep.
- [ ] Franchise scope: Components visible; no Ingredients; no location inventory pages.
- [ ] Location scope: **Ingredient Inventory** (`ShelvingUnit`) and **Batch Prep** (`CookingPot`) visible; Components not in sidebar.
- [ ] `/ingredients` redirects to `/ingredient-inventory`.

### Franchise Components

- [ ] Create/edit component, toggle prep-ahead, edit recipe — works via definition modal.
- [ ] No stock cards, no forecast, no "Track at location" on page.
- [ ] Opening component opens definition modal only (no stock section).

### Ingredient Inventory

- [ ] Link ingredient from catalog; starts at 0; modal restock works.
- [ ] Forecast and stock cards behave as before.
- [ ] Delete tracking at location works.

### Batch Prep

- [ ] Only prep-ahead + tracked components listed.
- [ ] Fresh-prep components never appear.
- [ ] Track batch opens picker with only untracked prep-ahead components.
- [ ] Component stock modal: restock, correction, units, thresholds work.
- [ ] Location locked to current location in stock modal.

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
        FC --> Def[ComponentDefinitionModal]
        Def --> Recipe[ComponentRecipeEditor]
    end

    subgraph location [Location scope]
        II[Ingredient Inventory - ShelvingUnit]
        BP[Batch Prep - CookingPot]
        II --> AIM[AddIngredientModal]
        II --> IM[IngredientModal]
        BP --> ACM[AddComponentModal prepAheadOnly]
        BP --> CSM[ComponentStockModal]
        CSM --> CSS[ComponentStockSection lockLocation]
    end

    subgraph data [Data layer - unchanged]
        LI[location_ingredients]
        LC[location_components]
        CI[component_ingredients]
    end

    II --> LI
    BP --> LC
    Recipe --> CI
```

---

## Success criteria

1. Location inventory operations live under **two separate pages**: Ingredient Inventory and Batch Prep.
2. Component **definitions** live under **franchise scope** only, with no stock UI on the Components page.
3. **Two separate modals** for component definition vs component stock — no `mode` prop switching.
4. No backend/schema changes; existing link, track, transaction, and forecast APIs unchanged.
5. Batch Prep only surfaces prep-ahead tracked components; fresh-prep inventory path is Ingredient Inventory only.
