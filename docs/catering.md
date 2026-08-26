# Catering

High-level design and architecture for the catering system. Written for an engineer who has never seen it. It records **what catering is today, how the serving math works, and the design decisions** we've made so future contributors don't accidentally break them.

> If you read nothing else, read the two **hard constraints** below: the **linear storage invariant** (§2) and the **anchoring rule** (§4). Everything else is detail.

---

## 1. Overview — what catering is

Catering is **not** a separate product type. Catering items are ordinary `Item`s whose category is flagged for catering.

- **Category flag is the ONLY signal.** `Category.is_catering` is the sole, canonical definition of "is this catering." Nothing else gates it — not `per_person`, not the item's price shape, not the site it's ordered from.

```227:233:packages/zorgo/universal/interfaces.ts
export interface Category {
	category_id: number;
	name: string;
	is_catering?: boolean;
	rules: Rule[];
	active_promo_id?: number; // Tells the UI to highlight the category card or add a badge
}
```

- `**isCateringOrder**` — an order is catering if **any** of its items belongs to an `is_catering` category (`packages/zorgo/universal/utils/cateringUtils.ts`), via `getCateringBaseItemIds` (`packages/zorgo/universal/utils/menuUtils.ts`), which resolves the franchise's `is_catering` categories and returns every `base_item_id` in them — *every* item in the category counts, regardless of shape.
- **`per_person` only shapes serving math — it does not signify catering.** A category-flagged item with `per_person: null` (e.g. a flat-priced tray or a canned drink) is still fully catering; it just doesn't scale by headcount.
  - `**per_person === true`** → `item.quantity` is the **NUMBER OF PEOPLE** being catered (e.g. quantity = 30 means "feed 30 people"). This is the one anchor item per order in practice (Zestia: Gyro Bar).
  - `**per_person === false` or `null`** → flat/tray-style; `item.quantity` is a count of trays/units like any normal item. These are ordinarily attached as rule-item add-ons on the anchor item, not ordered as their own top-level line.

  **Real bug this shape caused (ZOR-396):** a category whose flag was never set held only `per_person: false` items — an order containing just those items skipped the catering flow entirely, because the old `getCateringBaseItemIds` filtered `base_items` on `per_person is not null` instead of checking the category flag. Fixed by deriving strictly from `Category.is_catering`.

```255:266:packages/zorgo/universal/interfaces.ts
export interface MenuItem {
	base_item_id: number;
	category_id: number;
	franchise_id: number;
	name: string;
	per_person?: boolean | null; // scales price/serving math per attendee; does NOT itself signify catering — see is_catering
	...
}
```

**Zestia (franchise 15): the canonical catering category is `231` ("Catering Items")**, chosen by checking which category's items real orders actually contain — 234/234 historical catering orders are anchored there, none anywhere else. A second category (`232`, "Catering A La Carte") existed with no order history and was retired outright (`supabase/migrations/20260826150000_zestia_retire_catering_a_la_carte.sql`) rather than also flagged — one franchise should have one canonical catering category unless real usage says otherwise.

`per_person` and `is_catering` ride along on the `OrderItem` once an order is built:

```334:336:packages/zorgo/universal/interfaces.ts
	is_catering?: boolean; // From categories.is_catering flag
	/** When true, each unit counts toward catering headcount minimums (menu `per_person`). */
	per_person?: boolean | null;
```

- **Components attach via Rules.** A catering item exposes add-ons (salad, dressing, sides…) through its `Rule`s. Component-based rules carry `RuleComponent`s; selecting one attaches a `Component` to the order line as an `OrderComponent`.

---

## 2. The serving-math model & the linear invariant

This is the single most important thing to preserve.

### Two different "rates" — don't confuse them


| Field                              | Lives on                             | Meaning                                                                                                       |
| ---------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `Component.servings_per_item`      | `Component` (recipe)                 | The **recipe rate** — how many servings the component contributes per item. **Calibrated by the ML nudgers.** |
| `OrderComponent.quantity_servings` | `OrderComponent` (stored order line) | The **per-unit servings rate captured on the order line** at order time.                                      |


```269:280:packages/zorgo/universal/interfaces.ts
export interface Component {
	id: number;
	servings_per_item?: number;
	...
}
```

```347:351:packages/zorgo/universal/interfaces.ts
export interface OrderComponent extends Component {
	quantity_servings: number;
	upcharge?: number;
	rule_id?: number;
}
```

### **HARD CONSTRAINT — the linear storage invariant**

> **Total prep for a line is ALWAYS `quantity_servings × order_item.quantity`. This relationship is linear and must stay linear in stored data.**

Both inventory paths bake this in:

- **Deduction** (`apps/zorgo_backend/api/main_service/src/inventory/deduction.ts`):

```77:79:apps/zorgo_backend/api/main_service/src/inventory/deduction.ts
		for (const line of lines) {
			const servings = (line.quantity_servings ?? 0) * (item.quantity ?? 0);
			if (servings <= 0) continue;
```

- **Nudging** (`apps/zorgo_backend/api/main_service/src/inventory/nudging.ts`) — the ML regression that re-estimates rates assumes the same product:

```128:132:apps/zorgo_backend/api/main_service/src/inventory/nudging.ts
		entries.push({
			componentId: row.component_id,
			servings: (row.quantity_servings ?? 0) * ((row as any).order_items?.quantity ?? 1),
			timePlaced: order.time_placed,
		});
```

**Implication:** any non-linear adjustment (e.g. step functions, §4) must be applied at **read/aggregation time**, never written back into the stored `quantity_servings`. If you fold a step-function result into the stored line, you corrupt both inventory deduction **and** the ML nudging regression — they will silently learn the wrong recipe rates.

---

## 3. `getCateringOrderBreakdown` — the kitchen prep sheet

Defined (currently a stub) in `packages/zorgo/universal/utils/cateringUtils.ts`.

```31:36:packages/zorgo/universal/utils/cateringUtils.ts
export function getCateringOrderBreakdown(
	order: Order,
	units, // some map to bring each component to its display units?
): CateringOrderBreakdown {
	return {} as CateringOrderBreakdown;
}
```

**Contract (target):**

- **Input:** an `Order`.
- **Output:** aggregated `OrderComponent[]` — **one row per component**, where the row's total servings = **sum over all items of `quantity_servings × quantity`** (the same product as deduction, see §2).
- **Returns raw amounts, not formatted strings.** Whether a row reads "1 lb 14 oz" (weight) or "30 units" (count) is a **consumer/UI concern**, handled by a separate `measurementUtils` module. The breakdown util stays unit-agnostic.

**Planned `Component` fields that drive formatting (NOT yet on `Component`):**

- `measurement_type: "weight" | "count"`
- `display_unit: string` (e.g. `"units"`)

These are **planned**, not implemented. `measurementUtils` will read them to format the raw amounts the breakdown returns.

---

## 4. Step-function distribution (the salad case) — DESIGN DECISION RECORD

Some components don't scale linearly with people — they scale by a **step function**.

**Real client salad spec:**


| People | Salad    |
| ------ | -------- |
| 0–9    | none     |
| 10–14  | 10 units |
| 15–19  | 15 units |
| 20–24  | 20 units |
| …      | …        |


### Decision: salad is **1 unit per person** (`s = 1`)

The "10 → 10, 15 → 15" pattern comes from **flooring people to a step, then multiplying by `s`** — not from a per-step lump.

> **Common misconception to avoid:** "10 people → 2 units" confuses the **step COUNT** (`P / 5`) with **units**. That's wrong given the client's own numbers — 10 people get **10** units, not 2. The rate is per **person**, the step only controls rounding.

### Two new nullable columns on `rule_components`


| Column        | Meaning                                           | Null behavior                 |
| ------------- | ------------------------------------------------- | ----------------------------- |
| `min_people`  | Threshold below which the component isn't offered | `null` ⇒ always offered       |
| `people_step` | Round-down increment (in people)                  | `null` or `1` ⇒ smooth linear |


**"Amount per step" is DERIVED (`people_step × s`), never stored.** Storing it would create a second source of truth that can drift from `s`.

### The transform

```
effectivePeople(P) = P < min_people ? 0 : floor(P / people_step) * people_step
total              = effectivePeople(P) × s
```

**Worked table** (`min_people = 10`, `people_step = 5`, `s = 1`):


| People `P` | `effectivePeople(P)` | Salad total |
| ---------- | -------------------- | ----------- |
| 9          | 0                    | 0           |
| 10         | 10                   | 10          |
| 14         | 10                   | 10          |
| 15         | 15                   | 15          |
| 23         | 20                   | 20          |


### **HARD CONSTRAINT — the anchoring rule**

> **Flooring is anchored at 0, and `min_people` MUST be a multiple of `people_step`. Validate this on save.**

This keeps the math trivial (`floor(P / people_step) * people_step`) and means we **don't need a `step_mode` enum**. With `min_people = 10` and `people_step = 5`, the floor naturally lands on the thresholds. If `min_people` were not a multiple of `people_step`, the first served step would be off-grid and we'd need extra logic — so we forbid it at authoring time.

### Layering / ownership — where each concern lives

- **Form / input layer** — gates whether the component is **selectable/shown** (reads `min_people`). Pure UX gating.
- **Data model** — `rule_components.min_people` + `rule_components.people_step`. The per-person rate `s` stays on the **existing `quantity` / `servings_per_item`** field (no new rate field — see §7).
- `**getCateringOrderBreakdown**` — the **ONLY** place the step math runs, via a shared `effectivePeople` helper. It also **re-applies `min_people`** as defense-in-depth against malformed client payloads (never trust the client to have gated correctly).

---

## 5. Related fix — `RuleComponent.quantity` is now trustworthy

Historically `rule_components.quantity` was **not selected** in `getRules`, so it silently defaulted to `1`. It's now selected, so it can carry the **real per-person rate** for a rule-added component.

```620:658:packages/zorgo/universal/utils/menuUtils.ts
			rule_components (
				component_id,
				upcharge_price,
				quantity,
				components (
					name
				)
			)
		...
		components: (rule.rule_components ?? []).map((component: any) => ({
			component_id: component.component_id,
			upcharge_price: component.upcharge_price ?? 0,
			quantity: component.quantity ?? 1,
			name: component.components?.name ?? component.name ?? "",
		})),
```

```316:321:packages/zorgo/universal/interfaces.ts
export interface RuleComponent {
	component_id: number;
	name: string;
	quantity: number;
	upcharge_price: number;
}
```

Context: this is why §4 can rely on `quantity` to carry `s`. Before the fix, every rule-added component looked like `s = 1` regardless of authoring.

---

## 6. Future work / deferred (with rationale)

- `**measurement_type` / `display_unit` + `measurementUtils` formatting** — build alongside the UI that consumes the breakdown. No value adding the columns before something formats with them.
- **Catering inventory deduction of STEPPED amounts** — today inventory uses the **linear** path (`quantity_servings × quantity`). When we wire catering deduction, it must reuse the **same `effectivePeople` helper**, not the raw product. **Drift risk until then:** linear deduction over-/under-counts stepped components (e.g. it'll deduct for 23 people when only 20 effective are prepped). Acceptable short-term; fix when catering deduction is built.
- **Optional rounding to ¼ units** at the **formatting layer** only — a consumer-driven `roundTo` option, if a client needs it. Never in stored data.
- **Tray-style (`per_person === false`) step semantics** — validate against a real tray example before assuming `min_people` / `people_step` map cleanly. Don't assume.
- `**step_mode` enum (round up / nearest)** — build **only** if a client ever needs non-floor behavior. Deferred; do not build speculatively.

---

## 7. Open questions / risks

- **Component-level `min_people` vs order-wide `FranchiseCateringConfig.minimum_people_required`.** These are different gates and must be reconciled, not conflated: one gates **whether the whole order is allowed**, the other gates **whether a single component is offered**.

```17:22:packages/zorgo/universal/interfaces.ts
export interface FranchiseCateringConfig {
	minimum_notice_hours: number | null;
	minimum_people_required: number | null;
	minimum_price: number | null;
	does_cater: boolean | null;
}
```

- **Where is the per-person rate `s` authored?** Confirm it's `RuleComponent.quantity` (§5) vs `Component.servings_per_item`. **Do not introduce a third field** — pick one and document it. (Working assumption: `RuleComponent.quantity` for rule-added components.)

