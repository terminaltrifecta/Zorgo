---
"@zorgo/next": minor
---

Add `@zorgo/next/order-page`, a self-contained `/order/[orderId]` page component (the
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
