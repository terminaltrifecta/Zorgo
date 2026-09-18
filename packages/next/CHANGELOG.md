# @zorgo/next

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
