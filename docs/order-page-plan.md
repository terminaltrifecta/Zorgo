# Order page: notification fan-out, itemized pricing, portion PDF

Covers three things that all land on the same surface — the order page in `zorgo_site`
(`app/order/[orderId]`) and in the `@zorgo/next` restaurant sites (zestia's
`app/order/[orderId]` + `OrderPanel`).

---

## Part 1 — Notification fan-out and the missing customer email ✅ SHIPPED

### What actually happened (verified, not inferred)

`agent_alerts` row for order 7664, `order.catering.confirmed`, 2026-08-30 21:57:25:

```json
{
  "sent":   ["kcjayd@gmail.com" × 10],
  "errors": ["Too many requests. You can only make 10 requests per second..."],
  "staffRecipients": 10
}
```

Identical alerts exist for 7644, 7645, 7651 (`order.catering.requested`).

Chain of events:

1. `subscribersForLocation(21, 15)` returns **10 staff recipients**.
2. Both catering flows build per-recipient HTML, because each staff member gets their
   own order token (`mintOrderUrlsByRecipient` — a shared token would let one holder act
   as another). Per-recipient content forces `sendNotificationEmail` down its
   function-`html` branch.
3. That branch fires **one `resend.emails.send` per recipient, all in parallel**
   (`packages/zorgo/backend/notifications/transports.ts:41-62`), and applies
   `redirectEmailRecipients([r.email])` to each *individually*. The dev redirect collapses
   the addresses but not the sends — **10 identical emails to one inbox**. That is concern #1.
4. The customer's confirmation is the **11th** concurrent send, sitting last in the same
   `Promise.all` (`orderNotifications/trigger.ts:262-278`). Resend's cap is 10 req/s. The
   customer send took the 429.
5. `order.confirmation_email_sent` is only emitted when that send returns no errors
   (`trigger.ts:280-285`), so no event was written and **the customer got nothing**.
   That is concern #2.

**This is a production bug, not a dev artifact.** Any location with ≥10 real subscribers
drops mail the same way, and the customer send — the one transactional obligation in the
batch — is the last element of the array, so it is the one that loses the race.

### Fix (decided)

**Serialize + throttle the per-recipient send path.** In
`sendNotificationEmail`'s function-`html` branch, replace the unbounded
`Promise.all(map(...))` with a bounded-concurrency walk sitting under Resend's 10/s cap.

- Lives in `transports.ts`, so every caller (`cateringRequested`, `cateringConfirmed`, and
  any future per-recipient send) gets it without knowing about it.
- Cap as a module constant next to `emailFrom`. Batch-of-N per second, not a token bucket —
  the ceiling is a fixed vendor limit, not a tuning problem.
- No new dependency: a small `for` loop over chunks with an `await` between them. Reaching
  for p-limit/bottleneck for one call site does not clear the bar.

Once the staff sends no longer saturate the window, the customer send stops being starved
and `order.confirmation_email_sent` starts landing again. No change needed in
`orderNotifications/trigger.ts`.

Note the gate is **module-level, not per-call**. A per-call limiter would not have caught
this bug: the staff fan-out and the customer's mail are two separate
`sendNotificationEmail` calls racing inside one `Promise.all`, and Resend counts the
account. Only their *starts* are queued, so a ten-recipient fan-out costs a second.

### Dev collapse — throttling alone does not fix concern #1

Throttling makes all 11 sends *succeed*, which in dev is still 10 identical emails in one
inbox, just slower. `collapseRedirectedRecipients` in `devRedirect.ts` keeps one send when
every message would be rewritten to the same address; identity in production, where each
recipient's message really is for a different person.

### Shipped

| File | Change |
|---|---|
| `notifications/devRedirect.ts` | `collapseRedirectedRecipients` |
| `notifications/transports.ts` | module-level `rateLimited` gate on every send; collapse applied to the per-recipient branch |
| `agent_service/src/engine/triggerWorker.ts` | per-skill worker loops the batch instead of reading `jobs[0]` |

19 tests added across `devRedirect.test.ts`, `transports.test.ts`, `triggerWorker.test.ts`.
The three rate-limit/collapse cases were verified to fail against the pre-fix transport.
No change was needed in `orderNotifications/trigger.ts`.

### Tests

`packages/zorgo/backend/notifications/transports.test.ts` — extend the existing fake Resend:

- 11 per-recipient sends never exceed the cap within one window (fake clock, count calls
  per tick).
- All 11 are attempted and reported in `sent` (today the 11th lands in `errors`).
- Batched-string path is untouched (regression guard).
- If the collapse lands: with `DEV_NOTIFICATION_EMAIL` set, 10 recipients ⇒ 1 send; unset,
  10 recipients ⇒ 10 sends.

`orderNotifications/trigger.test.ts` — the customer send is attempted and
`confirmation_email_sent` is emitted when a location has 10+ staff subscribers. This is the
failing case for the bug; write it first.

---

## Part 2 — Itemized price breakdown, both surfaces ✅ SHIPPED

### What exists

`itemizeOrder(order, promotion?, tip?)` in `packages/zorgo/universal/utils/priceUtils.ts:330`
already returns exactly the shape both pages need: `lines[]` (name, quantity, unitPrice,
lineTotal, `perPerson` flag, `addOns[]` with group name + upcharge) plus
subtotal/discount/tax/serviceFee/tip/total. Nothing new is needed to compute a receipt.

### The one real problem

`itemizeOrder`'s totals come from `calculateCharges(order, promotion)`, which **recomputes
from current menu prices** and takes the promotion as an argument. That is correct at
checkout, where the cart is the truth. It is wrong on an order page:

- the order page has no `Promotion` object, so a stored discount silently becomes 0;
- a menu price edited after the order was placed changes the displayed total;
- for a confirmed catering order, `order.charges` is what Stripe actually took.

### Fix (decided): extend `itemizeOrder`, do not fork it

Prefer the order's own charges when it has them, fall back to `calculateCharges` when it
does not (a live cart). Both existing helpers are already there — `getSuccessfulCharges`
(`priceUtils.ts:390`) and `aggergateCharges` (`priceUtils.ts:395`).

```ts
export function itemizeOrder(order, promotion?, tip = 0): ItemizedOrder {
  // A placed order's money is what was billed, not what the current menu would bill.
  // An un-charged cart has nothing settled, so it still prices itself.
  const settled = getSuccessfulCharges(order.charges);
  const { subtotal, discount, tax, service_fee, total } = settled.length
    ? aggergateCharges(settled)
    : calculateCharges(order, promotion);
  ...
}
```

Consequence to accept and state on the page: `Σ lineTotal` can differ from a settled
`subtotal` if the menu moved after the order. The invariant in
`priceUtils.test.ts:468-470` asserts they are equal — it must be re-scoped to the
un-charged branch, and a new case added for the settled branch.

Callers stay unchanged: `CartOrderSummary` and checkout operate on carts with no
successful charge, so they keep hitting `calculateCharges`.

### The component

New `packages/zorgo/universal/components/OrderItemized/OrderItemized.tsx`, sitting next to
`OrderStatus` and following it exactly:

- pure render from `itemizeOrder(order)`, **never fetches** — same contract as `OrderStatus`;
- `itemClasses` slot object + `ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES` + `mergeOrderItemizedItemClasses`,
  copying `OrderStatus`'s slot mechanism verbatim, for the reason its own comment gives:
  a restaurant site's Tailwind only scans `dist/components.mjs`, so a class named only in
  the defaults never reaches that site's CSS;
- reuses `formatPrice` from `universal/utils/receiptUtils.ts:52`;
- catering lines render "N guests × $X/person" from `perPerson` + `unitPrice`, matching the
  wording `CartOrderSummary` already uses.

Exported from `universal/components/index.ts`; picked up by `@zorgo/next` through the
existing `export * from "@zorgo/universal/components/OrderStatus"` pattern in
`packages/next/src/index.ts:20` (add the sibling line).

### Wiring

- **zorgo_site** `app/order/[orderId]/page.tsx` — render below `<OrderStatus>`, dark
  defaults, no overrides.
- **zestia** `app/order/OrderPanel.tsx` — render inside the Grey 1 card body under
  `<OrderStatus>`, passing a `ZESTIA_ORDER_ITEMIZED` slot object next to the existing
  `ZESTIA_ORDER_STATUS` in `app/components/brand.ts`.
- `forCustomer()` in `app/order/order-view.ts` needs **no change** — it strips events and
  actor names; items and charges were already being shipped to the client.

### Tests

`OrderItemized.test.ts` (colocated, `globals: false`):

- a catering per-person line renders guests × unit rate, not `×N`;
- an add-on line with `upcharge: 0` renders "included";
- a removed item never appears (the `status !== "removed"` filter);
- `mergeOrderItemizedItemClasses` — an override replaces its default, an omitted slot keeps it.

`priceUtils.test.ts`:

- settled charges win over recomputed ones (the fix above);
- an order with a stored discount and no `promotion` argument still shows the discount;
- the existing `Σ lineTotal === subtotal` invariant, re-scoped to the un-charged branch.

---

## Part 3 — Portion/component breakdown and the downloadable PDF ✅ SHIPPED

### What exists

- `generateCateringOrderPdf(order, franchise, components)` —
  `packages/zorgo/backend/cateringPdf.tsx`, `@react-pdf/renderer`, server-only. Sections:
  Event Details, Items Ordered, Add-Ons, **Components**, Pricing.
- `getOrderComponentBreakdown(order)` — `universal/utils/cateringUtils.ts:18`, pure, already
  handles pooled choice-group division and item-type add-ons.
- `getComponentDisplayQuantity(component)` — `cateringUtils.ts:101`, the same string the PDF
  prints.
- `ORDER_SELECT` already fetches `order_item_components` / `order_item_selected_components`,
  so any `fetchOrder` result can feed the breakdown with no extra query.

Only two callers exist today, both in agent_service: `orderNotifications/trigger.ts:182`
and `cateringBrief/trigger.ts:119`. Nothing serves a PDF over HTTP yet.

### Generalize the generator (one file, section flags)

Rename to `generateOrderPdf(order, franchise, { components, sections })` in the same file.
`sections` is a flag set, defaulting to today's five so both existing callers change only
their import name:

| Flag | Contents | brief | receipt | invoice (later) |
|---|---|---|---|---|
| `eventDetails` | name/email/phone/pickup/location | ✅ | — | ✅ |
| `items` | items + guest counts | ✅ | ✅ | ✅ |
| `addOns` | grouped selection totals | ✅ | ✅ | ✅ |
| `components` | portion/component breakdown | ✅ | — | — |
| `pricing` | itemized totals | ✅ | ✅ | ✅ |
| `remittance` | terms, due date, pay-to | — | — | ✅ |

Two named presets so call sites never hand-assemble a flag set:

- `ORDER_PDF_BRIEF` — what the emails attach today (unchanged output, byte-for-byte).
- `ORDER_PDF_RECEIPT` — what a customer downloads: no staff contact block, no kitchen
  component table, `itemizeOrder`'s pricing.

Invoice is **not built now**. The flag table above is the shape it slots into when it
arrives; adding a sixth flag and a third preset is the whole change. No invoice code,
no invoice types, no placeholder file.

`pricing` should render from `itemizeOrder(order)` rather than the loose
`order.subtotal/tax/total` fields it reads today — one pricing authority across the PDF,
the email and both order pages.

### Delivery (decided): backend endpoints returning bytes

Two routes, one generator, no drift from what the emails attach:

- `GET /orders/:orderId/pdf?variant=brief|receipt` — `main_service/src/routes/orders.ts`,
  behind the existing session middleware. Same `franchiseOfLocation` + `authorize({capability:
  "orders.view", ...})` guard `/:orderId/detail` already uses. Serves either variant.
- `GET /catering/order/:orderId/pdf?token=…` — `main_service/src/routes/catering.ts`,
  mounted ahead of session auth, next to the existing token-gated `GET /order/:orderId`.
  Reuses that route's `resolveOrderAccess` + `resolved.orderId !== orderId` check and the
  `isRateLimited` guard verbatim. **Serves `receipt` only** — a customer token must not be
  able to pull the kitchen brief with staff contact details on it.

Both respond `application/pdf` with `Content-Disposition: attachment`. `@react-pdf/renderer`
stays server-side; no restaurant-site bundle grows.

### Frontend

- **zorgo_site** order page: a `<PortionBreakdown>` table rendering
  `getOrderComponentBreakdown(order)` + `getComponentDisplayQuantity` — the same rows the
  PDF's Components section prints — plus a "Download brief (PDF)" link to
  `/orders/:id/pdf?variant=brief`. Component-name column, quantity column, nothing else.
  Local to `apps/zorgo_site/app/order/[orderId]/`; it has exactly one consumer, so it does
  not go in `universal/components` until a second one exists.
- **zestia / `@zorgo/next` sites**: `OrderPanel` gets a "Download receipt (PDF)" link to
  `/catering/order/:id/pdf?token=…`, styled as the existing brand link. **No component
  breakdown** — that is kitchen data, and `order-view.ts` exists precisely to keep staff-side
  detail off this page.

### Tests

- `cateringPdf.test.ts` — the presets select the right sections (assert on the element tree
  the generator builds, not on rendered bytes: no `renderToBuffer` in a unit test);
  `ORDER_PDF_RECEIPT` omits `eventDetails` and `components`.
- `orders.test.ts` / `catering.test.ts` — hand-rolled fakes in the style already there:
  session route 403s without `orders.view`; token route 401s on a token minted for a
  different order; token route refuses `variant=brief`.
- `cateringUtils` breakdown logic is already covered; no new cases unless the render finds a gap.

### Shipped

| File | Change |
|---|---|
| `packages/zorgo/backend/cateringPdf.tsx` | `generateOrderPdf` + `buildOrderPdfDocument` + `ORDER_PDF_BRIEF`/`ORDER_PDF_RECEIPT` presets; pricing now renders from `itemizeOrder` |
| `packages/zorgo/backend/cateringPdf.test.ts` | new — asserts on the element tree per preset |
| `packages/zorgo/backend/index.ts` | export rename |
| `packages/zorgo/preview-pdf.ts` | import rename |
| `apps/.../agent_service/src/skills/{orderNotifications,cateringBrief}/trigger.ts` | import rename, pass `ORDER_PDF_BRIEF` |
| `apps/.../main_service/src/routes/orders.ts` | `GET /:orderId/pdf?variant=brief\|receipt` |
| `apps/.../main_service/src/routes/catering.ts` | `GET /order/:orderId/pdf?token=…` (receipt only) |
| `apps/zorgo_site/app/order/[orderId]/PortionBreakdown.tsx` | new — local component, name + quantity columns |
| `apps/zorgo_site/app/order/[orderId]/page.tsx` | portion table + blob-download brief/receipt PDF links (session route needs the Bearer header `apiFetch` carries) |
| `ZorgoRestaurants/apps/sites/zestia/app/order/OrderPanel.tsx` | plain `<a>` PDF link (token route needs no client-side fetch) |

Route/component tests extend `orders.test.ts`, `catering.test.ts`. No test runner exists in
the ZorgoRestaurants repo, so the zestia link change has none.

### Follow-up — invoice-style receipt

Requested after the first ship: a receipt PDF that reads like an actual invoice, plus the
receipt download surfaced on ztech too (it only had the brief link).

- `generateOrderPdf` header (shared by both brief and receipt) now shows `franchise.name`,
  a `CATERING ORDER` tag when `order.is_catering`, the order ref, and both `Placed` and
  `For` dates — pulled from `order.time_placed`/`order.time_requested`.
- Items section replaced the old "Items Ordered" table + aggregated "Add-Ons" block with a
  real itemized layout driven by `itemizeOrder(order).lines`: each line is
  `name × qty ⋯⋯⋯ lineTotal`, with that line's add-ons indented underneath at their own
  price (`sections.addOns` still gates whether add-ons render, now per-item instead of as
  a separate block). The kitchen "Components" table is unchanged and brief-only.
- Header and pricing footer were pulled out into `PdfHeader`/`PdfFooter` builder functions
  inside `cateringPdf.tsx` so both presets share them — kept as plain functions called
  directly (`PdfHeader()`, not `<PdfHeader />`) rather than JSX components, because
  `cateringPdf.test.ts` asserts on the un-rendered element tree by walking `props.children`;
  a real `<Component />` element hides its output from that walk until something actually
  renders it.
- `formatAddOnPrice`/`formatCateringLineLabel` moved from `OrderItemized.tsx` to
  `universal/utils/receiptUtils.ts` — they were pure formatting functions living inside a
  component file, and the PDF generator needed them too. `OrderItemized.tsx` re-exports both
  so its existing import path is unchanged.
- `apps/zorgo_site/app/order/[orderId]/page.tsx` — `handleDownloadPdf` now takes a
  `variant` and there are two buttons (brief, receipt), matching what zestia already had.
- Also fixed, found while typechecking: `c.body(pdf, ...)` in both `orders.ts` and
  `catering.ts` didn't typecheck (`Buffer` isn't assignable to Hono's `Data` because of the
  `ArrayBufferLike` vs `ArrayBuffer` generic) — wrapped as `new Uint8Array(pdf)`. Pre-existing
  from the first ship, unrelated to this follow-up otherwise.

---

## Sequencing

Three independent slices — each ships and is testable alone.

1. ~~**Notifications.**~~ ✅ shipped, see Part 1.
2. ~~**`itemizeOrder` charges preference + `OrderItemized`.**~~ ✅ shipped, see Part 2.
3. ~~**PDF.**~~ ✅ shipped, see Part 3.

## Notes on files touched

| File | Change |
|---|---|
| `packages/zorgo/universal/utils/priceUtils.ts` | `itemizeOrder` prefers settled charges |
| `packages/zorgo/universal/components/OrderItemized/` | new shared component (slot-classed) |
| `packages/zorgo/universal/components/index.ts` | export it |
| `packages/next/src/index.ts` | re-export it |
| `packages/zorgo/backend/cateringPdf.tsx` | `generateOrderPdf` + section presets |
| `packages/zorgo/backend/index.ts` | export rename |
| `apps/.../agent_service/src/skills/{orderNotifications,cateringBrief}/trigger.ts` | import rename only |
| `apps/.../main_service/src/routes/orders.ts` | `GET /:orderId/pdf` |
| `apps/.../main_service/src/routes/catering.ts` | `GET /order/:orderId/pdf` |
| `apps/zorgo_site/app/order/[orderId]/page.tsx` | itemized block, portion table, PDF link |
| `ZorgoRestaurants/apps/sites/zestia/app/order/OrderPanel.tsx` | itemized block, PDF link |
| `ZorgoRestaurants/apps/sites/zestia/app/components/brand.ts` | `ZESTIA_ORDER_ITEMIZED` slots |

## Cleanup spotted in the area (flagging, not doing)

- `zorgo_site/app/order/[orderId]/page.tsx` still carries the `DEBUG`/`debug(...)`
  scaffolding marked TEMPORARY for the confirm-button diagnosis. Delete it while in the file.
- `mapOrderRow` (`orderUtils.ts:1016`) never sets `franchise_id`, but the zorgo_site order
  page reads `order?.franchise_id` and falls back to a `LocationStore` lookup. Either map it
  or drop the read.
- `aggergateCharges` is misspelled and public. Rename while Part 2 is touching it.
