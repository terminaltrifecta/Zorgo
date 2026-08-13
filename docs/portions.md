# Portions

Applying rules, selections, and removals to *part* of an item — half a pizza, one
end of a sub, one quarter of a cake — instead of the whole thing.

Not pizza-specific. A portion scheme is a franchise-owned menu entity describing
how one food can be cut, and any item variant can point at one.

---

## 0. Status

**Done — the database pattern and the types are in place.**

| | |
|---|---|
| `supabase/migrations/portioned_modifications.sql` | enum `portion_geometry`, table `portion_schemes`, `items.portion_scheme_id`, `item_rules.is_portionable`, `portion text` + format check on the three order junctions. Idempotent; restates what was applied by hand. |
| `packages/zorgo/universal/schemas.ts` | `PortionSchema`, `PortionGeometrySchema`, `PortionSchemeSchema` (row shape), `portion` on `SelectionSchema` and `OrderComponentSchema` |
| `packages/zorgo/universal/interfaces.ts` | `ItemVariant.portion_scheme_id` + joined `portion_scheme`, `Rule.is_portionable`, `portion` on `Selection` and `OrderComponent` |
| `packages/zorgo/universal/utils/portionUtils.ts` | `parsePortion`, `portionWeight`, `splitUpcharge`, `divisionsFor`, `portionLabel`, `remapPortion`, `portionKey` / `parsePortionKey`, `portionRows`, `selectionWeight`, `weightedUpcharges`. Exported from `utils/index.ts`. |
| `portionUtils.test.ts` | 36 tests — coordinate validation, proration, the never-under-charge money invariant, label derivation, the divisor round-trip that guards section ordering, and per-section component rows |
| `useItemCustomization` | `placeOption` / `clearOption` / `recutSelections`, weighted `max_selection` and `included_quantity` accounting, and per-section component servings (§4) |
| `menuUtils.ts` | joins the scheme row onto the item, so the prebuilt `menu.ts` carries it |
| `orderUtils.ts` + `ORDER_STORE_CONSTANTS` | `portion` on all three junction inserts, read back in `mapOrderItem` / `groupRuleSelections`, and `processOrderComponents` preserves per-section rows |

The feature is dark: every `items.portion_scheme_id` is null and every
`item_rules.is_portionable` is false, so nothing behaves differently until menu data
opts in.

**Not started.**

1. Three of the four geometry renderers — `PortionPicker` in `packages/next` covers
   `radial`; `grid`, `linear` and `count` still fall back to it.
2. `selectionKey` / `dbSelectionKey` in the POS route (§6) **must** include `portion`.
   The one place a miss is silent rather than loud.
3. Server-side `upcharge` recomputation at insert (§6, trust boundary).
4. maverickpizza still forks `ItemCustomizationForm` (§4).

No cart/checkout decisions are locked in yet, by design — none of them can contradict
the coordinate model, because a portion is just a string on a row that already exists.

---

## 1. The coordinate model

A portion is a string: `"<index>/<divisions>"`, 1-indexed and **positional**.

- `"1/2"` means *the first of two sections*. It does **not** mean "one half of
  coverage."
- Coverage of more than one section is expressed as **more than one row**. Pepperoni
  on the whole pizza while the customer is in halves mode = two rows, `1/2` and `2/2`.
- Absent / null portion = the whole item. This is what every existing order row
  already means, so nothing has to be backfilled.

**The invariant:** one row per covered section, and each row's money and mass is that
section's share. Coverage is row count, never a fraction's numerator. Every pricing
and quantity rule below falls out of that one sentence.

### Section ordering (why it is not arbitrary)

Section order is fixed per geometry, and consecutive indices must be **spatially
adjacent**, so that any divisor of the division count partitions cleanly — sections
1–3 of 6 are exactly section 1 of 2.

- `radial` — contiguous arcs from 12 o'clock, counter-clockwise
- `grid` — column-major: down the left column, then the next column
- `linear` — one end to the other
- `count` — equal shares of a countable quantity, no geometry

Get this wrong and switching a customer from sixths to halves has no defined answer.
(An early draft numbered `radial` quarters clockwise — TL, TR, BR, BL — which made
sections 1+2 the *top* half while 2-way section 1 was the *left* half. Quarters and
halves then described different cuts and remapping was impossible.)

---

## 2. Database

### `portion_schemes` — exists (franchise namespace)

```
id             serial primary key
franchise_id   integer not null → franchises(franchise_id) on delete cascade
geometry       portion_geometry not null      -- enum: radial | grid | linear | count
name           text not null                  -- franchise's own wording
min_divisions  smallint not null default 1    -- check >= 1
max_divisions  smallint not null              -- check between min_divisions and 12
unique (franchise_id, name)
```

Current data:

| id | franchise_id | geometry | name | min | max |
|---|---|---|---|---|---|
| 1 | 16 | radial | two sided pizza | 1 | 2 |

Notes on the shape as built:

- **Geometry is a pg enum, not a lookup table.** Correct call — the set is closed by
  the fact that each value needs a renderer in `packages/next`. A developer adding
  `triangle` does `alter type portion_geometry add value 'triangle'` in the same
  change that adds the renderer. No display name is needed because the scheme carries
  the franchise's own `name`; nothing user-facing ever shows the geometry slug.
- **No `labels` column.** Labels are derived (see §5). Add a `labels jsonb` later only
  when a franchise wants wording we can't derive — the derivation is the default, not a
  placeholder.
- `min_divisions = 1` means "whole" is a legal state, which it should always be.
- Single-column FK from `items`, no composite `(franchise_id, id)` FK. Deliberate:
  nothing else in this schema composite-FKs to franchise (`base_items.category_id`,
  `item_rules.category_id`, `rule_components.component_id` all have the same
  theoretical hole), auth middleware scopes writes by franchise, and adding the
  pattern in one table would be a one-off nobody follows.

### `items.portion_scheme_id` — exists

```
portion_scheme_id integer null → portion_schemes(id) on update cascade on delete set null
```

**Per-variant, not per-base-item.** This is the right placement: a 6" personal pizza
should not be splittable while the 14" is, and that is a property of the size. The
cost is that two sizes of the same pizza can silently disagree; the menu editor should
default a new variant to its siblings' scheme.

`null` = not portionable. Today every row is null, so the feature is dark.

### `item_rules.is_portionable` and the order junctions — applied

```sql
alter table item_rules add column is_portionable boolean not null default false;

alter table order_item_selected_components add column portion text;
alter table order_item_selected_items      add column portion text;
alter table order_item_components          add column portion text;
```

Each `portion` column gets the same check as `PortionSchema`:

```sql
alter table order_item_selected_items add constraint portion_format check (
  portion is null or (
    portion ~ '^[1-9][0-9]?/[1-9][0-9]?$'
    and split_part(portion,'/',1)::int <= split_part(portion,'/',2)::int
  )
);
```

Worth the constraint even though the app validates: it's the one place bad data
silently mis-charges rather than erroring.

`is_portionable` is per-rule because not every rule can be split. Toppings can. Crust,
size, and sauce cannot — you can't have thin crust on one half. Default `false` keeps
every existing rule behaving exactly as today.

---

## 3. Pricing

Prorate with ceiling, in cents:

```
portionWeight(portion)  = 1 / divisions   (1 when portion is absent)
splitUpcharge(cents, d) = Math.ceil(cents / d)
```

$1.00 topping on one quarter → 25¢. $1.75 on quarters → 44¢ per section.

Two consequences that make this cheap:

1. **`calculateItemPrice` needs no changes.** It already sums `selection.upcharge`
   (`packages/zorgo/universal/utils/priceUtils.ts:63`). Each portion row carries its
   own already-prorated upcharge, so the sum is correct by construction.
2. **Collapse when full.** If a selection covers every section, write it as one row
   with no portion and the full upcharge. Borrowed from Aloha; it makes the
   whole-item price exact (no `ceil` rounding drift), keeps kitchen tickets readable,
   and removes any need for remainder distribution.

### Quantity accounting

`item_rules.included_quantity` and `max_selection` must count **weighted units**, not
rows. Two halves of pepperoni = 1 topping, not 2. Today the logic is positional:

```ts
// hooks.ts ~:433 — current
upcharge: position < included ? 0 : basePrice
```

That becomes `weightedUpcharges`: a topping is a topping, so it takes one included
slot however little of the item it covers, and pays `ceil(basePrice × weight)` once the
slots run out. `max_selection` is the cap on summed weight (`selectionWeight`), so two
halves of pepperoni fill one slot rather than two.

This is the only genuinely fiddly part of the whole feature. It gets a test.

---

## 4. Client flow

Live hook: `useItemCustomization(baseItemId, seed?, editIndex?)` in
`packages/zorgo/universal/hooks/hooks.ts:332`.

Its selection state is `picked: Record<number, string[]>` — rule id → keys like
`"component:123"`, built by `ruleOptionDefs` at `:291`. Portions need **zero
structural change** to that state: the key gains a suffix.

```
"component:123"        → whole item
"component:123@1/2"    → first section only
```

**An option sits in exactly one place.** One section, or the whole item — never a
set of sections. Covering two halves of a pizza with pepperoni *is* pepperoni on the
whole pizza, so it is written as the whole-item key. That is the §3 collapse rule
turned into a state invariant rather than a cleanup pass, and it is why there is one
mutator instead of a toggle plus a placement path.

Hook API:

- `placeOption(ruleId, baseKey, portion, max?)` — put an option on a section
  (`portion` null = whole item). New, moving, or tapped where it already sits
  (= removed). Moving keeps the option's position, so it keeps its included slot,
  and skips the `max` check — narrowing to a section only lowers the weighted count.
- `clearOption(ruleId, baseKey)` — drop it wherever it was.
- `recutSelections(divisions)` — remap every key onto a new cut via `remapPortion`;
  selections neither count divides (halves → thirds) are dropped.
- `setComponentServings(componentId, servings, portion?)` — same model for the
  variant's *default* components, so "no cheese on the left half" is 0 servings on
  one section. `portionRows` expands those overrides into one row per section at
  draft time, collapsing back to a single whole row when every section agrees.
- `portionScheme` — null means this variant isn't splittable; render no portion UI.

`divisions` and the active section are **not** hook state. They are the form's
cursor — a portion only ever exists as a string on a row — so `ClientItemForm` owns
them and passes the resulting portion down to `RuleSection` / `ComponentsSection`.
Non-portionable rules ignore the cursor and stay whole-item.

Flow:

1. Item page loads. `variant.portion_scheme` is present → render the section picker
   above the rule groups (it rides along in the prebuilt menu payload, §6).
2. Customer picks a division count → `recutSelections`. This is exactly what the
   ordering invariant in §1 buys.
3. Customer taps a section, then an option → `placeOption` with `<index>/<divisions>`.

### Renderers

One per geometry value, in `packages/next/src/components/client/ItemForm/`, all with
the same props (`PortionPicker` is the `radial` one and today's fallback for the rest):

```ts
{ divisions: number; active: number | null; onSelect: (index: number | null) => void }
```

- `radial` — SVG arcs from 12 o'clock counter-clockwise
- `grid` — CSS grid, column-major fill
- `linear` — horizontal bar segments
- `count` — plain segmented buttons, no shape

Keep them dumb: they draw `divisions` sections, highlight `active`, and call
`onSelect`. All indexing rules live in the scheme and the utils, never in a renderer.

**Build these once, in `packages/next`.** Note that
`ZorgoRestaurants/apps/sites/maverickpizza/app/components/ItemCustomizationForm.tsx`
is a fork of the SDK's own form (now `ClientItemFormMaverickCustom`, driving the same
`placeOption` / `clearOption`). It still owns its own per-option left/whole/right
control, hardcoded to halves. De-fork it before adding more portion UI.

---

## 5. Labels — the UI↔data correspondence

The whole "does the UI match the data" question reduces to one rule: **the section
index is the only token both sides share.** The picker highlights index *n*; the cart
line, receipt, and KDS ticket all call the same `portionLabel(portion, scheme)` on the
same scheme row. There is no second mapping to keep in sync.

Derivation, geometry + divisions → label:

| geometry | 2 | 4 |
|---|---|---|
| radial | Left, Right | Top left, Bottom left, Bottom right, Top right |
| grid | Left, Right | Top left, Bottom left, Top right, Bottom right |
| linear | First half, Second half | — |
| count | First half, Second half | — |

Anything not in the table falls back to `Part {index} of {divisions}`. No portion →
`"Whole"`.

Known limitation: derived labels can't be variant-specific. A "Wing order" scheme
shared by the 6-piece and the 12-piece can say "First half" but not "First 6". If a
franchise needs that, it's either separate schemes per variant or the `labels jsonb`
column.

---

## 6. Order write / read path

- `orderUtils.ts` `insertOrderItems` — done; three junction inserts each write
  `portion`, and `ORDER_STORE_CONSTANTS.ORDER_SELECT` reads the column back.
- `orderUtils.ts` `mapOrderItem` / `groupRuleSelections` — done.
- `orderUtils.ts` `processOrderComponents` — done; removals still key off
  `quantity_servings === 0`, but rows are grouped per component and a portioned row
  keeps its section, with mass prorated by `portionWeight`.
- `apps/zorgo_backend/services/main_service/src/routes/orders.ts:194` and `:208` —
  `selectionKey` / `dbSelectionKey` **must** include `portion`. Miss this and POS
  change-detection treats left-pepperoni and right-pepperoni as the same selection,
  so edits silently no-op.
- Menu payload: `menuUtils.ts` carries the joined scheme row onto the item so the
  prebuilt `lib/generated/menu.ts` in each site has it — no runtime fetch on the item
  page.

### Trust boundary

`main_service/lib/utils.ts:823` recomputes the subtotal from the **client-supplied**
`selection.upcharge`. That's already loose; portions widen it, since a client could
claim a whole-pizza topping is a quarter-pizza price. Recompute `upcharge` server-side
at insert from the rule's base price and the row's portion. Same fix that was already
worth doing, now with a sharper edge.

---

## 7. Blockers and deferrals

**Blocker:** Maverick's ten specialty pizzas (base_items 511–520) have **no
`item_rules` at all**. "Add pepperoni to half the B-52" isn't expressible with or
without portions. They need category-level or per-variant topping rules first. That's
menu data work, independent of everything above.

**Deferred, with triggers:**

| Skipped | Add when |
|---|---|
| Per-section comments | A franchise asks. Cheap version: one nullable `order_items.portion_comments jsonb`, index-keyed. Don't add three more columns. |
| `pricing_mode` on schemes (Aloha's charge-full / charge-higher-half) | A franchise refuses prorated pricing. Proration is the fair default. |
| `labels jsonb` | Derived labels are wrong for someone's menu. |
| `ordering_note` column | Never. It was a third copy of an invariant a doc comment states and a test enforces — and the only copy nothing checks. |

---

## 8. Prior art

- **NCR Aloha** — fractional toppings, four pricing methods; base toppings are never
  fractional; the same topping on all fractions collapses to whole. The collapse rule
  and the base-vs-added distinction (`is_portionable`) both come from here.
- **Toast** — `selectionType: "PORTION"` nested selection nodes. No fractional
  quantities at all; portions are structural, not numeric. Same conclusion as our
  "coverage is row count."
- **Domino's** — positional codes `1/1`, `1/2`, `2/2`. Nearly identical to our
  coordinate string, which is a good sign for the format.
