# B3 (catering) + B4 (food truck) — execution plan

Companion to `docs/zestia-migration-plan.md`. Covers **ZOR-409** (B3, catering page) and
**ZOR-410** (B4, food truck + inquiry forms). Delete when both ship.

> Written 2026-08-28. Everything below was verified against code, the vendored
> `@zorgo/next` dist, and the **live** franchise-15 database on that date. Where a claim
> came from the migration plan rather than from re-reading the code, it says so.
>
> **The Linear issues themselves were NOT read** — the `claude.ai Linear` MCP connector
> was unauthenticated for this session. Run `/mcp`, connect it, then
> `get_issue ZOR-409` / `ZOR-410` and reconcile the scope below against the real tickets
> before starting. The migration plan's B3/B4 bullets are the only ticket text this plan
> reflects.

---

## Read this first: the seam is prebuild, not the store

Three separate questions in this session — where catering config lives, where the food
truck price catalog lives, where headcount/discount data lives — got the same answer from
Casey:

> *"catering discount / headcount / any other info that shouldn't be pulled into a store
> and doesn't fit cleanly into one should be pulled into the site in the prebuild step"*
> … *"which can be fetched by prebuild step"*

**This is the organizing principle for both tickets.** Franchise data that a page reads but
never mutates does not belong in a Zustand store or behind a hook. It gets fetched once at
prebuild, written to `lib/generated/*.ts`, and imported. That is already how `menu.ts`,
`locations.ts` and `jsonld.ts` work; B3 and B4 extend the same pattern rather than
inventing a fourth mechanism.

Two consequences worth stating up front, because they delete work people expect to do:

1. **`lib/generated/menu.ts` already contains the entire catering menu**, rules included.
   Verified by parsing the checked-in file: base item 348 (`Gyro Bar`) is present with
   `per_person: true`, `is_catering: true`, its variant, and **all ten** of its rules with
   `items`/`components` inline. B3 needs **no** package hook change to render its form.
2. **The prebuild pipeline is closed.** `runPrebuild()` (`packages/next/src/server.ts:575`)
   takes no options and exposes no hooks, and both `CLAUDE.md` and the wrapper's own
   comment forbid putting logic in `scripts/prebuild.ts`. So "prebuild it" means *adding an
   emitter to `@zorgo/next`*, not thickening the site's wrapper. That is **P1**, and it
   gates both tickets.

---

## Decisions locked this session

| # | Decision | Source |
| --- | --- | --- |
| D1 | The SetupIntent copy fix lands in **`@zorgo/next`**, not site-local. `PaymentStep` reads `intentType` and switches its label and success copy. | Casey, this session |
| D2 | Catering config, food-truck pricing, and any similar franchise data are **prebuilt into `lib/generated/`**, not pulled into a store or a hook. | Casey, this session |
| D3 | **`/payment-processed` is replaced by `/order/[orderId]`.** Not every `@zorgo/next` site has to move today, but that page is the eventual single source of truth for customer order status. | Casey, this session |
| D4 | A catering order's first customer-visible state is **"request received — we'll email you when it's confirmed."** | Casey, this session |

D3 + D4 together mean the customer lands on `/order/[orderId]?token=…` immediately after
submitting, and `OrderStatus` already renders exactly that first step —
`"order.catering.requested"` maps to `{ label: "Requested", color: "blue", icon: Clock }`
(`packages/zorgo/universal/components/OrderStatus/OrderStatus.tsx:37`). The only missing
piece is getting a customer token back at submit time. That is **P4**.

---

# Part 1 — Platform work

Seven items. **P1 and P2 gate both tickets and should ship first.** P3–P5 gate B3 only. P6
and P7 are independent and can ship any time.

Ship order: `P1 → P2` (parallel) → `P3, P4, P5` (parallel) → B3/B4 UI. P6/P7 whenever.

---

### P1 — `runPrebuild()` emits franchise feature config *(gates B3 + B4)*

**What's missing.** `runPrebuild()` writes `wrangler.toml`, `menu.ts`, `jsonld.ts`,
`locations.ts`, `branding.css`, `styles.json` and `logo.png`. It does not write anything
from `franchise_feature_config`, so a site has no build-time access to catering minimums,
the bulk discount, `preferred_time`, or the food-truck catalog.

**How sites get it today, and why that's wrong.** `MenuStore` calls
`getFranchiseFeatureConfig(franchiseId, "catering")` **directly against Supabase from the
browser** (`packages/zorgo/universal/store/MenuStore.ts:378-381`), and `useCateringConfig`
re-exposes four of its fields. See P7 — that path leaks staff email addresses to every
visitor, and D2 removes the need for it on a website.

**Do this.**

- Add a `featureConfig({ franchiseId, token })` emitter to `packages/next/src/server.ts`,
  alongside `locations()` (`server.ts:447`) which is the exact template to copy —
  `fetchData` → validate → `writeFileSync` into `lib/generated/`.
- It needs a backend endpoint. `routes/franchise-info.ts` has five routes and ends with
  `// add more routes for fetching info about a franchise`. Add
  `GET /franchise-info/feature-config/:franchiseId`. It inherits the file's
  `requireAccess({ franchiseOf: franchiseParam })` middleware at
  `franchise-info.ts:15` — confirm the wildcard `/:route/:franchiseId` pattern still
  matches a route added below it.
- **The endpoint must strip `notification_emails` and every `contact.forms[].email`.**
  These are staff addresses; they are not public site data and this file ships to the
  browser. Emit only the public shape:

  ```ts
  // lib/generated/featureConfig.ts — AUTO-GENERATED, do not edit.
  export const cateringConfig = {
    does_cater: true,
    minimum_notice_hours: 12,
    minimum_people_required: 10,
    minimum_price: 10000,
    preferred_time: null,          // absent on franchise 15 — see P3
  };
  export const cateringBulkDiscount = {
    is_active: true, full_discount_at: 70, maximum_percent_off: 0.1,
  };
  export const foodTruck = null;   // see P2
  ```

- Wire it into `runPrebuild`'s `Promise.all` (`server.ts:595`) using the **same
  `.catch(err => …)` tolerance as `locations`** — a franchise with no config row must not
  break the build.
- Vitest on the emitter: full row, absent row, and a row still carrying the legacy
  `notification_email` singular key (the `CateringConfig` preprocess at
  `franchiseFeatureConfigs.ts:26` handles it, so the emitter must not re-handle it).

**Live values for franchise 15**, read from the DB on 2026-08-28 — note the first two do
**not** match what the old site hardcodes:

| Key | DB value | Old site's fallback |
| --- | --- | --- |
| `minimum_notice_hours` | **12** | `?? 48` (`catering/page.tsx:135`) |
| `minimum_people_required` | 10 | `?? 10` ✅ |
| `minimum_price` | 10000 ($100) | not read at all |
| `preferred_time` | **absent** | `CATERING_PREFERRED_TIME = "13:15:00"` |

---

### P2 — one food-truck price catalog, fetched at prebuild *(gates B4)*

**The duplication.** The pricing math exists twice, character for character:

| | Site | Server |
| --- | --- | --- |
| File | `apps/restaurants/zestia/components/FoodTruckPriceEstimate.tsx:22` | `routes/contact/quote/pricing.ts:56` |
| Base | `foodTruckBase.basePricePerPerson = 1600` | `BASE_PRICE_PER_PERSON_CENTS = 1600` |
| Hours | `defaultServiceHours: 3`, `additionalHoursRate: 15000` | `DEFAULT_SERVICE_HOURS = 3`, `ADDITIONAL_HOUR_RATE_CENTS = 15000` |
| Fees | `serviceFee: 15`, `salesTax: 6` | `SERVICE_FEE_PERCENT = 15`, `SALES_TAX_PERCENT = 6` |
| Add-ons | `foodTruckInfo.addOns[]` — 5 entries | `ADD_ON_PRICE_MAP` — 5 entries |

Both carry `// TODO: ZOR-272`. They agree today; I diffed all five add-ons.

**The live defect.** The server matches add-ons **by display-name string**
(`ADD_ON_PRICE_MAP[addOn] ?? 0`, `pricing.ts:40`). The client sends
`raw.addOns` — the label strings — and the server recomputes the quote from them, ignoring
the `estimatedTotalCents` the client also sends. So **renaming an add-on on the site prices
it at $0 in the quote email, silently.** Nothing tests the two lists against each other.

**Do this.** Per D2, the catalog becomes a `food_truck` feature-config row and the site
gets it through P1's emitter.

- New `FoodTruckConfig` zod shape in
  `packages/zorgo/universal/franchiseFeatureConfigs.ts` (next to
  `CateringBulkDiscountConfig`, which is the closest model), registered in the
  `franchiseFeatureConfigs` map. Shape: `base_price_per_person_cents`,
  `default_service_hours`, `additional_hour_rate_cents`, `service_fee_percent`,
  `sales_tax_percent`, `minimum_booking_fee_cents`, `date_hold_deposit_cents`, and
  `add_ons: [{ key, label, description, price_per_person_cents }]`.
- **`key` is the wire value, `label` is display.** The form must submit `key`; `pricing.ts`
  must look up by `key`. That is the whole fix for the drift above.
- `pricing.ts` reads the config instead of its module constants. Keep the exported function
  names — `routes/contact/index.ts:107` and `quote/preview.ts` both import them.
- Seed franchise 15's row from the current `lib/foodTruck.ts` values. The `packages` array
  in that file is **dead** — nothing renders it (the page uses `foodTruckBase` only) —
  so do not migrate it.
- Vitest: a quote priced from config, an unknown add-on key (must be a rejected request or
  a loud zero, not a silent one), and the minimum-booking-fee threshold.

**Not in scope.** `minimum_booking_fee` is enforced only in the browser today
(`food-truck/page.tsx:159`). Moving it to config makes server-side enforcement *possible*;
whether `POST /contact/:franchiseId/quote` should reject an under-minimum quote is a
product call — flag it, don't decide it.

---

### P3 — `preferred_time` reaches the site *(gates B3)*

The migration plan lists this as ZOR-394 Backlog, "add `preferred_time` to `CateringConfig`."
**That is already done** — `franchiseFeatureConfigs.ts:17-21` has it, with an
`HH:mm:ss` regex. `catering_bulk_discount` is registered too (`:70`). ZOR-394's schema half
is shipped; only Linear is stale.

What is actually missing is two things:

1. **`useCateringConfig()` doesn't return it.** The hook returns eight fields
   (`hooks.ts:955`) and `preferred_time` is not among them. Under D2 this does **not** need
   fixing for B3 — the site reads P1's generated file. Leave the hook alone.
2. **Franchise 15's row has no `preferred_time` key at all** (verified against the live DB).
   So B3 still needs the `13:15:00` default; it just moves from a hardcoded constant to a
   documented fallback next to the generated import. Either set the DB key as part of this
   work or keep the fallback — but only one of them, and say which in a comment.

**Also worth knowing:** `getNearestPreferredTime` (`packages/zorgo/universal/utils/
locationUtils.ts:307`) only adds notice hours and snaps to the preferred clock time. It
does **not** check whether the resulting day is one the location is open, so the default
pickup date can land on a closed day. The old site has this bug today. Out of scope for
B3 unless you want it — but don't "fix" it by accident and don't ship a regression report
claiming it's new.

---

### P4 — a customer token at submit time *(gates B3's landing page — D3/D4)*

To land the customer on `/order/[orderId]?token=…` right after submitting, something has
to hand the browser a customer token.

**What exists.** `mintOrderUrl(orderId, userId?)` at
`apps/zorgo_backend/services/agent_service/src/skills/orderNotifications/trigger.ts:67`.
Called with no `userId` it mints the customer form — `{ orderId }`, no `userId` — which
`resolveOrderAccess` already resolves to zero capabilities, so the page renders read-only.
ZOR-422 already uses exactly this for the emailed customer link. **No new token type, no
new payload field, no new purpose string is needed.**

**What's missing.** It lives in `agent_service`; the site's submit path goes through
`main_service`.

**Do this.**

- Lift the mint helper (and `THIRTY_DAYS_SECONDS`) into `@zorgo/backend/orders/` next to
  `access.ts`, which is where `resolveOrderAccess` already lives. `agent_service` imports it
  from there; nothing about its behaviour changes.
- Return a customer token from the submit path. Prefer a **new dedicated route**
  (`POST /catering/order/:orderId/link`, rate-limited by IP the same way the other two
  routes in `routes/catering.ts:19` are) over widening `create-order`'s response — the
  token is an order-page concern and `routes/catering.ts` is already the file that owns
  every token-gated order surface.
- **Do not build the URL server-side for this path.** `mintOrderUrl` composes against the
  global `ZORGO_SITE_URL`, which still points at ztech; the migration plan's A5 section flags
  per-franchise link resolution as blocked until the B5 cutover. Return the bare token and
  let the site build its own relative `/order/${id}?token=${token}`.
- Vitest: token resolves to `capabilities: []`, resolves only for its own order, and the
  route refuses an order the caller didn't just create.

---

### P5 — `PaymentStep` stops lying about catering *(D1 — gates B3)*

**The bug.** `create-payment-intent.ts:60-71` branches on `order.is_catering` and issues a
**SetupIntent** for catering — the card is saved, nothing is charged until a manager
confirms. The checkout UI has no idea:

- `PaymentStep.tsx:71` renders `label={`Pay ${money(total ?? 0)}`}` and
  `loadingLabel="Processing..."`.
- `CheckoutForm.tsx:81` renders `title="You're all set" message="Payment successful. Thank you!"`
  on return.

So a catering customer is told they paid $2,400 when no money moved. `usePayment()` already
returns `intentType: "payment_intent" | "setup_intent"` (`index.d.ts:585`), sourced from the
API response at `PaymentStore.ts:141` — **the state is already there and nothing reads it.**

**Do this**, per D1, in `packages/next/src/components/client/CheckoutForm/`:

```ts
// PaymentStep.tsx
const { intentType, total } = usePayment();
const isHold = intentType === "setup_intent";

<SubmitButton
  label={isHold ? "Save card & send request" : `Pay ${money(total ?? 0)}`}
  loadingLabel={isHold ? "Sending…" : "Processing..."}
/>
```

- Same switch on `CheckoutForm.tsx`'s success `StatusPanel`: for a hold, "Request received"
  / "We'll confirm and charge your card then — nothing has been charged yet."
- Add the amount somewhere visible anyway. A saved card with no number next to it is worse
  than a wrong one; "we'll charge $X on confirmation" is the honest line.
- `resetCart()` on return (`CheckoutForm.tsx:63`) is correct for both — keep it.
- The hold copy strings should be overridable props, since "Save card & send request" is
  catering-shaped and a future site may hold a card for something else. Default them.
- Vitest: label and success copy for both `intentType` values.

`getReturnStatus` (`PaymentStore.ts:213`) already reads `setup_intent` out of the return
URL alongside `payment_intent`. That half is fine; don't touch it.

---

### P6 — delete the stale `useMenu` JSDoc *(independent, 5 minutes)*

`packages/zorgo/universal/hooks/hooks.ts:249-251` says:

> `items` excludes catering categories; use `allItems`, **`cateringPrimaryItem`**, or
> **`cateringAddOns`** when building catering flows.

Neither field exists on the returned object (`hooks.ts:258-278` returns
`{ items, allItems, categories }`). They only ever existed in the deprecated
`packages/website-core/src/hooks/useMenu.ts:42-43`.

The old implementation also keys the primary off `per_person === true`, which **contradicts
the locked ZOR-396 decision** that `Category.is_catering` is the sole catering signal and
`per_person` only shapes serving math. So the doc points at an API that is both missing and
wrong.

**Do this.** Delete the two names from the comment and say where catering data actually
comes from on a website (P1's generated file). Do **not** re-add the fields — D2 makes them
unnecessary for sites, and the file directly above at `hooks.ts:64` already carries the
author's own note that `useCateringConfig` is slated for removal in a later
`@zorgo/next` catering pass.

---

### P7 — `franchise_feature_config` is world-readable *(independent; security)*

Found while tracing where `useCateringConfig` gets its data.

```
policyname                          roles       cmd     qual
franchise_feature_config_anon_read  {anon}      SELECT  true
```

`USING (true)` for `anon`, on a table whose rows contain `notification_emails`. Franchise
15's catering row lists five addresses — `info@`, `paul@`, `george@`, `steve@gozestia.com`
and the owner's personal `kcjayd@gmail.com` — and the `contact` row exposes
`ahanna4321@gmail.com` as the food-truck inbox. Every one of those is readable by anyone
holding the public anon key, for **every franchise**, not just Zestia.

This is live today, independent of B3/B4, and `MenuStore.ts:378` is why the client has the
key pointed at it in the first place.

**Do this**, and file it separately — it should not wait on either ticket:

- Replace the blanket anon policy with a column- or key-scoped read (a view exposing only
  the public keys, or drop anon read entirely once P1 lands and nothing client-side needs
  it).
- Then remove `getFranchiseFeatureConfig` from `MenuStore`'s refresh path for website
  consumers. Check the POS/KDS/kiosk callers first — they authenticate, so the
  `{authenticated}` policies still cover them.
- This is also the strongest argument for D2 as a general rule, and worth a line in the
  migration plan's "Standing principle" section.

**Related, unfixed, already filed:** ZOR-421 lists `routes/metrics.ts:35` and
`routes/marketing.ts:21` as the same shape of hole at the API layer. Not this plan's work,
but the same reviewer should probably take both.

---

# Part 2 — B4, the food truck (ZOR-410)

The simpler of the two, as expected. **The backend is already done.**
`POST /contact/:franchiseId/quote` survived the A3 email normalization intact
(`routes/contact/index.ts:107`), resolves its recipient from the `food_truck` contact slot
via `resolveContactSlot` (`:122`), and renders the franchise-branded `FoodTruckQuoteEmail`.
Franchise 15's slot is configured and enabled. **B4 is a UI port plus P2.**

### The precedent to copy

`app/components/InquiryForm.tsx` is the finished answer to "what does a Zestia form look
like" — `ZESTIA_FIELD` spread onto every field, `ZESTIA_SUBMIT_CLASS` resolved through
`mergeButtonItemClasses`, the `Fields` split so state-reading children sit inside
`DynamicFormShell`'s provider, throw-on-failure so the form lands on `error` and stays
retryable. Follow it; don't invent a second form idiom.

### Work

1. **`app/food-truck/page.tsx`** — `Hero` + `Section`, matching `contact/page.tsx`'s shape.
   The old page's `DetailCard` ("By default, our truck includes": Gyros / Service / French
   Fries) has no equivalent in the new site; build it as a local function in the page per
   the component convention, or as a plain `<dl>`. Don't port `@/components/DetailCard`.
2. **`app/food-truck/FoodTruckForm.tsx`** — port `food-truck/page.tsx:36-224`. Field for
   field it maps onto `@zorgo/next`'s Form kit with **no gaps**: `NameFields`, `EmailField`,
   `PhoneField`, `TextField`, `ClickableField`, `DateTimeRange`, `LocationField`,
   `DiscreteNumberField`, `ConditionalRenderer`, `SubmitButton`, `useFormStatus`,
   `useFormValues` are all exported from the index bundle. Verified against
   `dist/index.d.ts`.
3. **`FoodTruckPriceEstimate`** — port, reading P2's generated config instead of
   `lib/foodTruck.ts`. Submit `add_on.key`, not the label (P2).
4. **The below-minimum branch** (`page.tsx:159-181`) is good UX and should survive the port:
   under the minimum, the contact fields and submit button are hidden and the user is
   pointed at `/catering`. Keep the behaviour, restyle to brand — the amber palette is not
   in the Zestia system. Note the reciprocal link: catering's own page should point *back*
   at the food truck for large events.
5. **Success state** — the old page swaps the form for a confirmation panel
   (`page.tsx:71-81`). `InquiryForm` does the same thing with `useFormStatus().isSubmitted`,
   which is cleaner than the old page's two `useState`s. Use that.

### Site-wide follow-through

- **`brand.ts` already lists `/food-truck` in `ORDER_CTA_SILENT_PREFIXES`.** Do not remove
  it — add the page's own CTA. Header pill silence is deliberate (a quote flow must not
  send people to Craver).
- **`sitemap.ts` needs `/food-truck`** in `STATIC_ROUTES`. While there: `/about`,
  `/careers` and `/contact` are all built and all missing from that list. Add them, or file
  it — but don't leave it unnoticed twice.
- Nav already has "Food truck" (`NAV_ITEMS`), sentence case, so **CT-02's sibling is
  already handled**.

### Watch out

- **The Form kit is in `index.mjs`, which Tailwind never scans.** `app/globals.css:17-19`
  `@source`s only `components.mjs`, `item-page.mjs` and `legal.mjs`. Any class that exists
  only as a Form-kit *default* will not be emitted into this site's CSS. This is the same
  trap `brand.ts`'s `ZESTIA_ORDER_STATUS` comment documents for `OrderStatus`. It is why
  `ZESTIA_FIELD` fills every slot rather than a few — do the same. (Adding a fourth
  `@source` line is the alternative; it costs build time and pulls in class names for
  components this site never renders. Prefer filling slots.)
- **`cn()` in the package is `parts.filter(Boolean).join(" ")` — no tailwind-merge.** A slot
  override *appends*; it cannot reliably replace a default. Safe for classes the default
  doesn't set. When it matters, own the element. (Migration plan, "Brand system in code" §4.)

---

# Part 3 — B3, the catering page (ZOR-409)

606 lines in the old page, and the form logic is the least of it. Sequence: P1 → P5 → P4,
then the page.

### 3.1 The menu data is already on disk

`lib/generated/menu.ts` carries the full catering menu. Confirmed by parsing the committed
file:

- **`Gyro Bar`** — base item 348, `per_person: true`, `is_catering: true`, 1 variant, and
  all ten rules embedded with their `items`/`components`.
- **Category 231 "Catering Items"** — `is_catering: true`, 8 base items.
- **Category 232 is gone.** The `20260826150000_zestia_retire_catering_a_la_carte` migration
  **has been applied** — contrary to the migration plan's "unapplied as of 2026-08-26"
  warning. The copy pass appears applied too (every catering item has a description). The
  plan's own instruction applies: verify migration state against the DB, don't trust the doc.

So the page reads `menu` from the generated import and derives what it needs locally,
using the helpers B2 already wrote:

- **`rulesForItem(menu, item)`** (`app/menu/menu-theme.ts:130`) — merges category + item +
  variant rules and dedupes by `rule_id`. Use it; the Gyro Bar's rules all hang off the base
  item here (unlike the gyros, whose rules hang off category 227), but the helper is correct
  either way and B3 must not hand-roll a second merge.
- **`ruleCharges(rule)`** (`:162`) — an upcharge only displays when
  `included_quantity < max_selection`. **This matters more on catering than anywhere.**
  Rules 443 (`Choose your spreads`, max 2 / included 2) and 446 (`Protein Choice`, max 2 /
  included 2) include everything they offer, but their options still carry
  `upcharge_price: 300` as a list price. Rendering it raw puts "+$3.00" on free options.
  Rules 438, 439, 444, 445, 477 have `included_quantity: 0` and **do** charge.
- **`ruleSubtext(rule)`** (`:169`), `money()`, `categoryTheme()` — reuse as-is.

`is_catering` on the order is derived **server-side** from the category flag
(`main_service/lib/utils.ts:224-226` → `getCateringBaseItemIds` → `isCateringOrder`), not
from what the client sends. So the site does not need to set `is_catering` on the cart item
for the SetupIntent branch to fire, and the canonical ZOR-396 predicate is enforced where it
should be. The old page's `is_catering: true` / `per_person: true` on `addItem` are
decorative.

### 3.2 What to port, and what to leave

Port from `apps/restaurants/zestia/app/catering/page.tsx`:

- `buildRuleOptions` (`:62`) — resolves each rule item's real price from the menu variant,
  falling back to `upcharge_price`. Non-obvious and load-bearing.
- `buildSubRuleGroups` (`:101`) + the `ConditionalRenderer` sub-rule rendering (`:305`) —
  picking a protein reveals that protein's own rules. Real behaviour, no package equivalent.
- `sortCateringRules` (`:91`) — component-only rules first, and it **filters out rules with
  zero options**. See §3.5: that filter is currently hiding a data problem.
- `distributePortions` (`:35`) — spreads `included_quantity` across the chosen options.
  **There is no package replacement.** The `portionRows` / `weightedUpcharges` /
  `splitUpcharge` / `PortionPicker` family in `@zorgo/next` is pizza-cutting geometry
  (halves, quarters, `portion_geometry`), a different problem. Port it as site-local.
- The `PricePreview` block (`:333`). It's `PerPersonSummary` aliased
  (`index.d.ts:697`), takes `guestCountFieldId`, and is exported. Keep using it.
- The mobile/desktop `GuestCountField` ↔ `DiscreteNumberField` swap (`:361-387`). Both are
  exported.
- Consent checkboxes and their `/terms#tos-consent` / `#sms-consent` deep links. Both
  anchors must exist on the new `/terms` page — **check before shipping**.

Leave behind:

- The **disabled decorative fields** — `_gyroBarBase` and `_gyroBarDefaultComponents`
  (`:252-289`), a permanently-disabled "Gyro Bar" checkbox and three disabled "Included"
  checkboxes. That's a fake control impersonating a real one. Render "White pita, tomato,
  sliced onion" as text.
- The **`fulfillmentOption` field** (`:392`), which has exactly one option, `"pickup"`,
  hardcoded disabled, with `initialValue: ["pickup"]`. A single-option required picker is
  not a choice. The delivery branch behind it (`:446-471`) is dead — its `TODO` at `:446`
  says the whole path is unwired, and it renders a second `DateTime` with a prop signature
  (`initialValue={{date, time}}`) that doesn't match the component. **Delete both.** If
  delivery ships later it is a new feature, not a resurrected branch. `delivery_fee_cents`
  and `max_delivery_radius_miles` are in the delivery config, so the data is waiting.
- `@/components/DetailCard`, `@/components/layout/Title`, `@/components/Mission` — replaced
  by `Hero` / `Section` / local functions.

### 3.3 The submit path — the part that actually changed

Old (`page.tsx:150-244`): `resetCart` → `setCustomer` → `addItem` → `setTimeRequested` →
`setLocationId` → `setSelectedLocation` → `setOrderType(2)` → `await startCheckout()` →
`router.push("/payment")`, then `/payment-processed` at the end.

New, per D1/D3/D4:

1. Same cart seeding. `useCart` and `useLocation` are both exported from `@zorgo/next`;
   note the renames — `locations` → `availableLocations`, `setSelectedLocation` →
   `setLocation` (`index.d.ts:472-482`).
2. `startCheckout()` → the server returns a **SetupIntent** because the order is catering.
3. Payment step renders with P5's hold copy: "Save card & send request", "nothing has been
   charged yet."
4. On success, fetch a customer token (P4) and redirect to `/order/${orderId}?token=${token}`.
5. `OrderStatus` renders "Requested" as step one — D4's copy, already built.
6. **`/payment` and `/payment-processed` are not ported.** D3.

**On composition:** `CheckoutForm` is a single page component with hardcoded
empty-cart/"Browse the menu" copy that's wrong for a catering request. Every piece is
separately exported — `CheckoutShell`, `CheckoutSteps`, `DetailsStep`, `PaymentStep`,
`StatusPanel`, `OrderLines`, `OrderTotals`, `PromoCode`, `ContactFields`, `ConsentFields`.
Compose those with a Zestia `CheckoutFormItemClasses`; don't fork the file and don't try to
prop-drill `CheckoutForm` into shape. Same Tailwind-scanning caveat as B4 — `CheckoutForm`
is in `components.mjs`, which **is** scanned, so its defaults do land; but any slot you
override still only appends.

**The site's `/checkout` page and `ClientItemForm` / `EDIT_ITEM_MODAL` stay dead.** The
migration plan is explicit that they're stock scaffolding kept until Zestia comes off
Craver. B3 must not accidentally revive the cart flow: catering is the *only* thing on this
site that reaches a payment surface.

### 3.4 CT-01 and the page shell

CT-01 asks for a key-detail strip above the form: party size, notice needed, starting price.
All three come from P1's generated config — `minimum_people_required: 10`,
`minimum_notice_hours: 12`, `minimum_price: 10000`. **Read them; don't retype them**, and
note the notice is 12 hours, not the 48 the old site falls back to.

Everything else follows the established shell: `Hero` (`app/components/Hero.tsx`), `Section`
with an eyebrow, `max-w-prose` on prose only, the `press` class on anything pushable but
never on nav links, `ZESTIA_BUTTON` for the CTA. `/catering` is already in
`ORDER_CTA_SILENT_PREFIXES` — add the page's own CTA, don't remove the entry. Add
`/catering` to `sitemap.ts`. The old `catering/layout.tsx` carries a `Service` JSON-LD block
and rich OG metadata worth porting; its `images` URL points at the WordPress upload path,
which dies at the B5 cutover — repoint it.

### 3.5 Data problems found in the catering menu

Not blockers for the port, but they're wrong today and the page will render them wrong.
File as a data ticket alongside ZOR-397.

**Three rules on the Gyro Bar have zero items and zero components:**

| rule_id | group_name | items | components |
| --- | --- | --- | --- |
| 440 | Greek Salad Tray | 0 | 0 |
| 441 | Rice Pilaf Tray | 0 | 0 |
| 442 | Pita Chips | 0 | 0 |

`sortCateringRules` filters them out, so they've been invisible — but `Greek Salad Tray`
(500) and `Rice Pilaf Tray` (499) are real base items in category 231 that the catering form
**cannot currently sell**. They're presumably meant to be reachable through rule 445
("Trays", 2 items) — verify which two, and either populate 440/441 or delete them.

**`Pita Chips` is duplicated as a rule:** 442 (empty) and 444 (3 items, `max_selection: 1`).
Delete the empty one.

**`per_person` is inconsistent inside category 231** — `Rice Pilaf Tray`, `Greek Salad Tray`
and `Pita Chips` are `false`; `Spinach Pies`, `Beverages`, `Pure Leaf Iced Tea` and
`Chocolate Chip Cookie` are `null`. Per ZOR-396 this doesn't affect the catering predicate,
which is the category flag — but anything reading `per_person` to decide serving math (flat
vs. tray vs. headcount) will treat `false` and `null` differently unless it's careful.
Normalize the column or make the reader explicit. Only base item 348 is `true`, so the
"which item is the primary" question has one answer today.

---

## Open questions for Casey

1. **`preferred_time`** — set `"13:15:00"` on franchise 15's catering config row, or keep it
   as a site-side default? P3 either way; just pick one so it isn't in both places.
2. **`minimum_notice_hours` is 12 in the DB, 48 in the old site's fallback.** The old site
   only used 48 when the config failed to load, so 12 is what production has been using —
   but worth confirming 12 is intended before it becomes prominent CT-01 copy.
3. **Food-truck quote recipient is `ahanna4321@gmail.com`** (franchise 15's `contact.forms`
   `food_truck` slot), not `foodtruck@gozestia.com`. Intended?
4. **Rules 440/441 (Greek Salad Tray, Rice Pilaf Tray)** — populate them, or are those trays
   meant to be sold only through rule 445 "Trays"?
5. **Delivery.** B3 deletes the dead delivery branch. Confirm catering is pickup-only for
   the cutover; the delivery config keys exist and unused.
6. **Below-minimum food truck quotes** — should the server reject them, or keep it a
   browser-side nudge? P2 makes rejection possible for the first time.
