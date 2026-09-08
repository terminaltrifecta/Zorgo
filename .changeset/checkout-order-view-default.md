---
"@zorgo/next": minor
---

`CheckoutForm`'s success panel now links to the scaffold's `/order/[orderId]` page ("View your order") by default when the order id and its read token survived the redirect, instead of always falling back to "Back home". `successAction` still overrides this for a site that builds its own order page.
