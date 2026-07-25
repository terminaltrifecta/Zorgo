# Catering improvement plan

Working doc for the `square-integration`-era catering cleanup. **Delete this file when the
last box is ticked** — the durable output is a rewritten `docs/catering.md`.

## Decisions locked (from grill, do not relitigate)

- A franchise has **N catering packages**, customer picks one. `cateringPrimaryItem` dies.
- The form is **one `<CateringForm/>` in `packages/website-core`**, styled by the `.form-*`
  global-class convention each site already defines, with a `classNames` escape hatch.
  Zestia's page becomes copy + `<CateringForm/>`.
- The brief is a **manager prep sheet**: table layout, **week mode + day mode**, component
  rollup, rows deep-link into the dashboard. Not cards.
- Catering config lives on **one `/catering` page, tabs `Packages | Rules | Brief`**, one
  dirty state, one save bar, built on `components/ui/*`.
- Catering minimums get **server-side enforcement** at order creation.
- Delivery is **kept but not shipped** — marked unimplemented, needs a full revisit.

## Deferred (separate tickets, not this pass)

- `LOCATION_ORDERING_TIMEZONE = "America/New_York"` (`locationOrderingAvailability.ts:9`),
  no `Location.timezone` column, ET hardcoded in `trigger.ts:84` and the skill config UI.
  Repo-wide, not catering-only. Catering stays ET-only.
- Delivery path (see phase 5).

---

## Phase 1 — Data model: what "catering" means

Blast radius: menu build, storefront menu, backend order classification. Review before moving on.

- [ ] Collapse the four competing catering predicates into one canonical definition
  - `Category.is_catering`
  - `menuUtils.ts:671` `is_catering: per_person !== null` (also spread *before* `...baseItem`,
    so a real column silently overrides it; and `per_person: false` counts as catering)
  - `isCateringOrder(order, cateringBaseItemIds)` — `cateringUtils.ts:3`, `main_service/lib/utils.ts:228`
  - `orders.is_catering` column — `trigger.ts:96`
- [ ] Fix `useMenu.ts:16` — `category?.is_catering === null` drops `is_catering: false`
  categories from the storefront menu entirely
- [ ] Replace `cateringPrimaryItem` (`useMenu.ts:20`, arbitrary `.find()`) with `cateringPackages`
- [ ] Single helper for the "split a serving across co-selected components" rule, currently
  duplicated as `serving_weight / componentCount` (`zestia/catering/page.tsx:196`) and
  `item.quantity / componentCount` (`cateringUtils.ts:33-42`)
- [ ] Fix metric weight bug — `cateringUtils.ts:99-108` treats one number as both grams and ounces

## Phase 2 — Server-side enforcement

Blast radius: order creation. Small but security-adjacent.

- [ ] Enforce `minimum_price` at order creation (currently read **nowhere** outside the settings form)
- [ ] Enforce `minimum_people_required` and `minimum_notice_hours` server-side (today only
  `zestia/catering/page.tsx:143-144`, with hardcoded `?? 48` / `?? 10` fallbacks)
- [ ] Gate the catering route + submission on `does_cater` (never checked anywhere)
- [ ] Delete debug `JSON.stringify` dumps from the production email path — `backendCateringUtils.ts:42-55`

## Phase 3 — `<CateringForm/>` drop-in

Blast radius: zestia storefront (live). Biggest single chunk.

- [ ] Build `<CateringForm/>` in `packages/website-core` — packages → rules → headcount →
  fulfillment → customer → consent → submit, incl. cart wiring currently in
  `zestia/catering/page.tsx:153-242`
- [ ] Package-selection step; auto-selects and hides itself at n=1 so Zestia is unchanged visually
- [ ] Render `variant.components` instead of the hardcoded "Gyro Bar" +
  "White Pita / Tomato / Sliced Onion" blocks (`page.tsx:251-289`)
- [ ] Move remaining hardcodes to config or derived defaults: `CATERING_PREFERRED_TIME`
  (`:53`), guest `max={200}` / `step={5}` (`:354-375`), the 48/10 fallbacks
- [ ] Reduce `zestia/app/catering/page.tsx` to copy + `<CateringForm/>`

## Phase 4 — Dashboard + brief

Blast radius: zorgo_site, agent_service. Independent of phase 3.

- [ ] `/orders` reads `?order_id=` and opens the existing `openOrderPreviewModal`
  (`orders/page.tsx` is 23 lines; `OrderTable.tsx:250`)
- [ ] Brief: table layout replacing cards, per-day/per-location component rollup, headcount,
  contact, address, totals — `emails/catering-brief.tsx:78-107`
- [ ] Brief: **week mode + day mode** (window is hardcoded 7 days at `trigger.ts:90`)
- [ ] Brief rows deep-link to `/orders?order_id=`
- [ ] Reconsider per-order PDF attachments (12 orders = 12 attachments)
- [ ] Merge `/catering/settings` into `/catering` as tabs `Packages | Rules | Brief`;
  one dirty state, one save bar (today: two independent save buttons, `JSON.stringify`
  diffing — `settings/page.tsx:89-90`)
- [ ] Pull brief cadence config out of `/skills` into the Brief tab
- [ ] Rebuild config sections on `components/ui/*` + `ToggleRow` — kill the hand-rolled toggle
  (`CateringConfigSection.tsx:73-94`) and the 20+ prop drilling
- [ ] Type the implicit `any` in `CateringBriefConfigBody.tsx` `handleTimeChange`

## Phase 5 — Delivery: mark, don't build

- [ ] Leave `website-core/src/components/catering/` (`CateringDatetimeField`,
  `DeliveryAddressField` — currently zero consumers) in place with an explicit
  unimplemented marker
- [ ] Same for the unreachable delivery branches in the form
  (`page.tsx:394` disabled Pickup, `:444-469`) — note that it needs a full revisit
  before any franchise enables delivery, rather than deleting

## Phase 6 — Close out

- [ ] Rewrite `docs/catering.md`:
  - §4 documents `min_people` / `people_step` / `effectivePeople` — **none exist**. The real
    mechanism is `component_quantity_behaviors` (`headcount_threshold` / `step_interval` /
    `step_size` / `maximum`) at `orderUtils.ts:143`, edited via `ScalingBehaviorModal.tsx`,
    and it applies to **base** components only — never rule-selected ones.
  - §3 calls `getCateringOrderBreakdown` a stub; the real, implemented function is
    `getOrderComponentBreakdown`.
  - Document the canonical catering predicate from phase 1 and the N-package model.
- [ ] File the deferred timezone ticket
- [ ] Delete `CATERING-PLAN.md`
