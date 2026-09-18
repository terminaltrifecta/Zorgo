# @zorgo/next

## 2.2.3

### Patch Changes

- d7df3cb: Fix `menuImageUrl` returning `null` for every item once `MenuStore`'s live refresh
  replaces the prebuilt menu with data fetched straight from Supabase — that refresh
  can never carry a `local_key` (a prebuild-only, filesystem-side-effecting stamp), so
  any page relying on the documented store-swap pattern (seed from the prebuilt menu,
  then swap to live `store.items`) lost every item photo the moment the client booted,
  even though the item detail page (which never touches the store) kept showing them.

  `useHydrateMenu` now also seeds a `image_id -> local_key` map from the prebuilt menu
  it's given, and `menuImageUrl` falls back to it when a live-fetched image has no
  `local_key` of its own. No site-side code change needed — this lands on the next
  `@zorgo/next` bump.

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
