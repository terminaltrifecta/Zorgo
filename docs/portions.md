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
| `packages/zorgo/universal/utils/portionUtils.ts` | `parsePortion`, `portionWeight`, `splitUpcharge`, `divisionsFor`, `portionLabel`, `remapPortion`, `portionKey` / `parsePortionKey`, `portionRows`, `selectionWeight`, `weightedUpcharges`, and for the generic surfaces `sectionLabel`, `portionGlyph`, `groupItemPortions`, `radialSectionPath` (§8). Exported from `utils/index.ts`. |
| `portionUtils.test.ts` | 49 tests — coordinate validation, proration, the never-under-charge money invariant, label derivation, the divisor round-trip that guards section ordering, per-section component rows, and the §8 grouping |
| `PortionPicker` | all four geometry renderers (`radial`, `grid`, `linear`, `count`) in `packages/next` |
| `packages/zorgo/native/components/PortionGlyph.tsx` | the RN section shape for the POS and the printed receipt (§8) |
| `Receipt.tsx`, POS `OrderSummary.tsx`, `OrderConfirmationEmail.tsx` | all three §8 surfaces group by section |
| `useItemCustomization` | `placeOption` / `clearOption` / `recutSelections`, weighted `max_selection` and `included_quantity` accounting, and per-section component servings (§4) |
| `menuUtils.ts` | joins the scheme row onto the item, so the prebuilt `menu.ts` carries it |
| `orderUtils.ts` + `ORDER_STORE_CONSTANTS` | `portion` on all three junction inserts, read back in `mapOrderItem` / `groupRuleSelections`, and `processOrderComponents` preserves per-section rows |
| `main_service/lib/reprice.ts` | `repriceOrderItems` — server-side `upcharge` recomputation and portion validation at the trust boundary (§6). 13 tests |
| `main_service/src/routes/selectionKey.ts` | portion-aware POS change detection (§6). 6 tests |

The feature is dark: every `items.portion_scheme_id` is null and every
`item_rules.is_portionable` is false, so nothing behaves differently until menu data
opts in.

**Not started.**

1. maverickpizza still forks `ItemCustomizationForm` (§4).
2. `PortionGlyph` draws `radial` only. Other geometries fall through to the unicode
   glyph, which covers halves and nothing past them.

**Loose end nearby:** `main_service/lib/OrderConfirmationTemplate.tsx` (224 lines) is
dead — nothing imports it, and its `EmailTemplateProps` is referenced only by its own
declaration in `lib/types.ts`. It is a second, drifted copy of the live
`OrderConfirmationEmail.tsx` and did not get the §8 treatment. Delete it.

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

One per geometry value, in `packages/next/src/components/client/ItemForm/PortionPicker.tsx`,
all four built and all with the same props:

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
- `main_service/lib/orders.ts` `fetchOrder` — done; it had forked the join and drifted,
  so it now selects `ORDER_STORE_CONSTANTS.ORDER_SELECT`. `ORDER_SELECT` gained the
  `locations (name)` join and the component measurement columns that the fork had and
  `mapOrderRow` / `groupRuleSelections` already read.
- `main_service/src/routes/selectionKey.ts` — done; extracted from the modify route and
  tested. A selection's identity is `type:rule_id:id` plus its portion, so left-pepperoni
  and right-pepperoni are distinct. Both key builders now serialize to the same flat
  shape — they previously did not, so an item with any selections never compared equal
  and every edit took the modified path.
- `main_service/src/routes/orders.ts` modify — done; existing selections are read with
  `portion`, added/removed annotation keys off it, and the re-insert after a modify
  writes it back (it was dropping portions on every POS edit).
- Menu payload: `menuUtils.ts` carries the joined scheme row onto the item so the
  prebuilt `lib/generated/menu.ts` in each site has it — no runtime fetch on the item
  page.
- `ORDER_SELECT` joins `items → portion_schemes` too, and `mapOrderItem` surfaces it as
  `OrderItem.portion_scheme`, so a read-back order knows its own geometry (§8).

### Trust boundary — done

The subtotal used to be summed from the **client-supplied** `selection.upcharge`,
which portions widened: a client could claim a whole-pizza topping at a quarter's
price. `main_service/lib/reprice.ts` `repriceOrderItems` now rewrites every
`upcharge` from the rule's own `upcharge_price` and the row's portion, via the same
`weightedUpcharges` the client uses, so both sides agree by construction. It runs in
`processNewOrder` and in the modify route before any total is computed;
`lib/orders.ts` `repriceOrder` is the DB-backed wrapper.

It rejects (→ 400) anything it can't price honestly:

| Rejected | Why it matters |
|---|---|
| unknown rule, or an option not on that rule | nothing to price it from |
| a rule not attached to the item by `item_id` / `base_item_id` / `category_id` | otherwise an order cites whichever rule prices a component most cheaply. Also what keeps a rule from another franchise out, since categories and base items are franchise-owned |
| `portion` on a rule with `is_portionable = false` | thin crust on half a pizza |
| `portion` on an item with no scheme, or divisions outside the scheme's min/max | claiming `1/12` on a two-way scheme buys a topping for a twelfth |
| a malformed `portion` | `parsePortion` assumes well-formed input and yields `NaN` money on garbage; `PortionSchema` is the guard |

Included slots are still assigned in the order the selections arrive, matching the
client. That lets a customer choose *which* options land in the free slots, which is
their call to make anyway.

**Still trusted:** `order_items.price_at_order` comes from the client's `item.price`.
Portions don't touch it, and repricing it would collide with POS price overrides, but
it's the same class of hole and `repriceOrder` already queries `items` — one column
away if it's ever worth closing.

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

## 8. Generic surfaces — receipts, POS, email

The site renders portions with the geometry picker. Receipts, the POS, and the
confirmation email have no shape to draw on, so they need the same grouping in words.

### The request, as given

> we need to reuse the portioning logic in the order confirmation email and the pos.
> because the emails and POS are generic unlike the site, we need to use the utilities
> to group the selections and component removals the same way the site does but without
> the glyphs. maybe raw labels that can account for all shape cases instead of just the
> radial one. for example, for a portion scheme of 1/4 and selections over parts 1/4,
> 2/4, 3/4 and 4/4, they would be listed under the item as "Section 1 of 1" as a
> bulletted list underneath. once you do the receipts we can move to the email side

Order of work: **the three receipt/POS surfaces first, then the email.**

### The three surfaces

| | |
|---|---|
| `packages/zorgo/native/components/Receipt.tsx` | the physical printed receipt — done |
| `apps/zorgo_pos/app/components/OrderSummary.tsx` | the POS order summary — done |
| `main_service/lib/OrderConfirmationEmail.tsx` | the digital receipt — done. It also gained removals, which it had never printed at all: the util hands them over grouped, so leaving them on the floor would have been a choice. |

All three consume the same `OrderItem` shape (`selections[].selections[].portion`,
`components[].portion`), so one grouping util serves all three:
`groupItemPortions(item)` returns one `PortionGroup` per covered section — the
whole-item group first, then sections in index order, each carrying the rules and
the removals that land on it.

An item with no portions yields exactly one whole-item group, so a surface renders
the groups unconditionally and shows the section heading only when
`item.portion_scheme` is set. There is no second render path to keep in sync, and
an item from a franchise with no scheme prints exactly as it did before.

**It groups and nothing else.** Every selection handed in comes back out — the util
never decides a row isn't worth printing. That call belongs to the surface, which is
why the Receipt keeps its own `quantity > 0` filter inline. A component at or below
zero servings is the one thing it does classify, into `removals`, because that is not
an absent row: it is "no cheese", and losing it changes the food.

A *positive* component only reaches a group when it carries a portion, as `additions`.
A whole-item component is the base recipe — implied by the item's name, and printing
"Ham, Sausage, Cheese" under every pizza is noise — but "pepperoni on the left" is the
whole point of the line, and for a franchise like maverickpizza whose toppings live in
`order_item_components` rather than in rule selections, it is the *only* record of what
the customer chose. `mapOrderItem` therefore maps every component row through, not just
the zeroes, and no longer prefixes names with `No ` — the surface supplies that word
(`Remove:`, `Removed:`, or KDS's red `No X`), so nothing reads "Remove: No Pepperoni".

### What was settled

- **Wording is positional on every geometry.** `sectionLabel` — `Section 1 of 2`,
  and `Whole` for a portion-less row. Deliberately *not* `portionLabel`: the derived
  words ("Left", "Top left") only exist for a few geometry/division pairs and need the
  scheme, and a receipt has to say something for every cut. Two functions, two
  audiences — the picker keeps the derived words, the generic surfaces take the
  positional ones.
- **No defensive re-collapse.** A selection covering every section is already one
  `portion: null` row by §3, written that way at draft time. These surfaces trust that
  and render what the data says. The whole-item group does get a heading — `● Whole` —
  but only on items that have a scheme.
- **Portion is the heading, rules nest under it.** Not a suffix per option; at four
  sections the suffix form is unreadable.
- **`compact_view` is untouched.** Grouping happens above the rule, so compact still
  comma-joins within each rule and needed no special case.
- **The scheme is now on the order.** `ORDER_SELECT` joins
  `items → portion_schemes`, and `mapOrderItem` puts it on `OrderItem.portion_scheme`.
  `sectionLabel` doesn't need it, but a *shape* does — a glyph can't know whether
  `1/2` is an arc or a bar without the geometry.

### Glyphs

Two renderers, because the three surfaces don't share primitives:

- **Unicode** (`portionGlyph`) — a plain string, so it works in email HTML, in RN, and
  anywhere else. `●` whole, `◐` `◑` radial halves, `■` `◧` `◨` for grid/linear.
  Returns `null` past that: unicode has no character for 1 of 3, and only one of the
  four radial quarters exists. A null glyph just leaves `sectionLabel` standing alone,
  which is the required output anyway.
- **`PortionGlyph`** (`packages/zorgo/native/components/`) — react-native-svg, for the
  POS summary and the printed receipt, both of which `ViewShot` rasterizes and so can
  carry a real shape. Covered sections fill **solid**, not shaded: the receipt prints
  1-bit at ~30mm, where an opacity fill is a smudge. Falls back to the unicode glyph
  for non-`radial` geometries.

The arc math (`radialSectionPath`) lives in `portionUtils` and is shared by the web
`PortionPicker` and the native glyph, so the two can't disagree about where section 2
is — which is the §1 ordering invariant, and the one thing that must not fork.

**Why not PNG for the email.** Gmail strips `data:` URIs on `<img>`, so an inline
data-URI glyph is blank for most recipients; the alternatives were a rasterizer
dependency in `main_service` with CID attachments, or a pre-generated sprite set in
storage. Unicode needs neither and is the same string the other two surfaces already
compute. If a franchise ever runs a non-halved scheme and wants the shape in email,
that's when the sprite set earns its keep.

---

## 9. Prior art

- **NCR Aloha** — fractional toppings, four pricing methods; base toppings are never
  fractional; the same topping on all fractions collapses to whole. The collapse rule
  and the base-vs-added distinction (`is_portionable`) both come from here.
- **Toast** — `selectionType: "PORTION"` nested selection nodes. No fractional
  quantities at all; portions are structural, not numeric. Same conclusion as our
  "coverage is row count."
- **Domino's** — positional codes `1/1`, `1/2`, `2/2`. Nearly identical to our
  coordinate string, which is a good sign for the format.
