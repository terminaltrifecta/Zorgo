# @zorgo/next

## 2.4.0

### Minor Changes

- `franchise_feature_config.catering.sections` ships to the site: prebuild writes it into `cateringConfig.sections` (bar tabs, plus an extras tab with `items`, `addon_rules` and `serves`). New type export `CateringSection`.
- The menu export now carries each component's `display_unit` and its `component_quantity_behaviors` row as `behavior`, so a catering page can show "about 2½ trays" from the same data the kitchen's brief scales by.
- An untargeted catering bulk-discount promotion is sized by the order's per-person headcount (mains only) and comes off the whole cart. The server takes `per_person` from the menu, not the client.

## 2.3.2

### Patch Changes

- Fix DynamicForm fields not clearing their value when conditionally unmounted (e.g. switching delivery to pickup, or deselecting an add-on that had a nested field open). `registerField`'s unmount cleanup now deletes the field's value from the form store, not just its config and errors, so stale data can no longer leak into submission or reappear on remount.

## 2.3.1

### Patch Changes

- Fix `DeliveryFields` importing `ORDER_STORE_CONSTANTS`, which isn't on the `@zorgo/next` surface the components bundle resolves against ("Export ORDER_STORE_CONSTANTS doesn't exist in target module").

## 2.3.0

### Minor Changes

- Delivery at checkout. `DeliveryFields` (pickup/delivery toggle + Places-backed address, rendered only when the franchise's delivery config says it delivers) is mounted in `DetailsStep` and exported for sites composing their own. `OrderTotals`/`OrderItemized` show a "Delivery fee" row; `useCart()` exposes `deliveryFee`, `orderType`, `deliveryAddress`. Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` for autocomplete + coordinates (per-mile fee, radius check); without it the field is plain text and only the flat fee applies.

## 2.2.4

### Patch Changes

- menuImageUrl derives the local ladder key from the storage path when `local_key` is absent (live-fetched menu), so item images survive the client-side menu refresh. Still never serves the bucket URL.

## 2.2.0

### Minor Changes

- 8243359: `CheckoutForm`'s success panel now links to the scaffold's `/order/[orderId]` page ("View your order") by default when the order id and its read token survived the redirect, instead of always falling back to "Back home". `successAction` still overrides this for a site that builds its own order page.
- 3942d58: Add `@zorgo/next/order-page`, a self-contained `/order/[orderId]` page component (the
  customer-facing, token-gated order status page). Ships with the scaffold too, so a new
  site gets it out of the box.

  - New export: `CustomerOrderPage` from `@zorgo/next/order-page` — fetches the order via
    `GET /catering/order/:orderId?token=...`, sanitizes it for a customer, and renders it.
  - New export: `OrderPanel` from `@zorgo/next/components` — the confirm/status/itemized
    card `CustomerOrderPage` renders, usable directly by a site that wants its own page
    wrapper (see zestia's `app/order/[orderId]/page.tsx` for the pattern).
  - New export: `forCustomer` from `@zorgo/next` — strips staff attribution and kitchen
    events from an order before it reaches a customer-facing page.
  - Scaffold: new sites get `app/order/[orderId]/page.tsx`, `app/order/layout.tsx` (noindex),
    a `robots.ts` disallow for `/order`, and the `@source` line for `order-page.mjs`.

- some shared component stuff
- 8243359: Add `PhotoBlock` to `@zorgo/next/components`: a generic photo + copy section (promoted from zestia's local component), styled via the same `itemClasses` convention as `Section`/`PageHero`.

## 2.1.1

### Patch Changes

- category limit

## 2.1.0

### Minor Changes

- some more seo stuff

## 2.0.0

### Major Changes

- uuuhhihuhhh restaurant does a lot of stuff

## 1.3.0

### Minor Changes

- images

## 1.2.0

### Minor Changes

- image support

## 1.1.6

### Patch Changes

- type annotations

## 1.1.5

### Patch Changes

- another small bug

## 1.1.4

### Patch Changes

- bug fix

## 1.1.3

### Patch Changes

- fixed partial broken package builds

## 1.1.2

### Patch Changes

- fix how environment variables are stored

## 1.1.1

### Patch Changes

- include cloudflare commands for prebuild as part of scaffolding

## 1.1.0

### Minor Changes

- incorporated prebuild script into updatable file, fixed some package building bugs

## 1.0.0

### Major Changes

- initialized zorgo/next

## 0.2.0

### Minor Changes

- set up package
