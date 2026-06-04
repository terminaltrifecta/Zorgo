# Promotions

## Philosophy

A promotion is either **applied to the order** (one discount line on the subtotal) or **applied to items** (one `discount_amount` per eligible item). These two modes are mutually exclusive on any given order — you can't have both at the same time.

The system is entirely automatic where possible. Customers shouldn't have to hunt for deals. The cart continuously re-evaluates which promotions apply and silently applies the best one, surfacing a modal only when a better option would require stripping a discount the customer is already getting.

Code-gated promotions (those with a `promo_code`) are the one exception — they're always user-initiated, always win, and bypass the comparison entirely.

## Promotion Classes

Every promotion falls into exactly one class, derived from its DB fields by `classifyPromotion` in `priceUtils.ts`:

| Class | Criteria | How discount is applied |
|---|---|---|
| **item** | `is_automatic = true` + `discount_target_type` is set | `discount_amount` + `display_price` written to each eligible cart item |
| **order** | `is_automatic = true` + `discount_target_type` is null | Written to the order as `promo_code` + `selectedPromotion` |
| **code-gated** | `is_automatic = false` | User enters the code; always wins; wipes item discounts |

## Data Model

`item.price` on `OrderItem` is **always the base menu price** — it is set once at add-time (`variant.price`) and never overwritten.

All item-level promo savings are expressed as `discount_amount` on the `OrderItem`:
- **Unconditional item promos** (no conditions): `fitPromosToMenu` bakes `display_price` onto `ItemVariant` in MenuStore; `checkBestPromo` reads this and sets `discount_amount = (price - display_price) × qty` on the cart item.
- **Conditioned item promos** (with `min_purchase_amount` etc.): `checkBestPromo` evaluates them via `getBestPromoDiscount` and sets `discount_amount` directly.

`display_price` on `OrderItem` is a **visual hint only** — it equals `price - discount_amount / quantity` and is set alongside `discount_amount`. It is never used in calculations.

`calculateOrderTotal` always sums `item.price` (base prices). Discounts are separate rows in the UI.

## Key Functions

### `classifyPromotion(promo)` — `priceUtils.ts`
The single source of truth for promotion class. All other functions call this rather than re-deriving the class themselves.

### `calculatePromoDiscount(promo, order, date)` — `priceUtils.ts`
Pure function. Given one promotion and an order (or a single-item mock order), returns the discount in cents. Handles all validation: `is_active`, platform, location, date range, schedule windows, min purchase. Returns 0 if any condition fails. This is the calculation primitive everything else builds on.

### `getBestPromoDiscount(order, activePromos, date)` — `priceUtils.ts`
The recommendation engine. Searches all automatic promos (both unconditional and conditioned item promos, plus order promos), skipping code-gated ones. Returns whichever approach yields the higher total discount:
- `{ discount, orderPromo }` — an order-wide promo won
- `{ discount, itemDiscounts }` — per-item promos won (best promo per item)
- `{ discount: 0 }` — nothing qualifies

Used by `checkBestPromo`.

### `checkBestPromo()` — `CartStore.ts`
Runs after every cart mutation (add, remove, update item). The definitive runtime enforcement of the "best promo" invariant:
1. If an order promo is active and no longer qualifies, it's removed (`removeOrderPromotion`).
2. `getBestPromoDiscount` is called to find the best option.
3. If item promos win: `discount_amount` and `display_price` are set on eligible items silently.
4. If an order promo would beat the current total item discount, it's either auto-applied (when `totalItemDiscount === 0`) or surfaced via the `onBestPromoChange` modal callback.

### `wipeItemPromos()` — `CartStore.ts`
Clears `discount_amount`, `applied_promo_id`, and `display_price` from all cart items. Called by `applyOrderPromotion` and by `usePromotions` when a valid code-gated promo is confirmed.

### `applyOrderPromotion(promo)` / `removeOrderPromotion()` — `CartStore.ts`
Enforce the mutual exclusion invariant at write time. `applyOrderPromotion` sets `selectedPromotion` + `promo_code`, then calls `wipeItemPromos()`. `removeOrderPromotion` clears both and calls `checkBestPromo()`, which re-derives and restores item discounts from scratch.

## Data Flow

```
Menu fetch
  └─ fitPromosToMenu() bakes display_price + active_promo_id onto ItemVariant
     (unconditional item promos only — no min_purchase_amount)

User adds item to cart
  └─ createBlankOrderItem: item.price = variant.price (always base)
  └─ checkBestPromo() runs
       ├─ getBestPromoDiscount() evaluates all item promos + order promos
       ├─ Item promos win → discount_amount + display_price set on eligible items
       └─ Order promo wins → silent apply or modal depending on existing item discounts

User enters promo code
  └─ usePromotions resolves the promo object
  └─ wipeItemPromos() — item discounts cleared
  └─ setPromoCode(code) — code stored for backend validation
  └─ removePromo() → removeOrderPromotion() → checkBestPromo() restores item discounts

Order submitted
  └─ Backend calls calculatePromoDiscount() directly — once for order promos,
     once per unique applied_promo_id for item promos (full order passed each
     time so min_purchase conditions evaluate against real totals)
  └─ Receipt uses aggregateCharges() + calculateDisplayTotalBeforeTip()
```

## The Mutual Exclusion Rule

One order, one discount mode. The UI should never show both `promo_code` and item-level `discount_amount` applying simultaneously.

- `applyOrderPromotion` → sets order promo → calls `wipeItemPromos()` (strips all item discounts)
- `removeOrderPromotion` → clears order promo → calls `checkBestPromo()` (restores item discounts)
- `wipeItemPromos` is the single write point for clearing item-level promo state

## Decision Flow

```mermaid
flowchart TD
    Fetch["Menu & promotions fetched"]
    Fetch --> Bake["Unconditional item deals baked\ninto displayed prices"]
    Bake --> CartChange["Customer adds or removes an item"]

    CartChange --> HasDeal{"Deal already\napplied?"}

    HasDeal -->|Yes| StillValid{"Still qualifies?"}
    StillValid -->|No| Remove["Remove it\nRe-evaluate from scratch"]
    Remove --> Evaluate
    StillValid -->|Yes| CanUpgrade{"Strictly better\ndeal now available?"}
    CanUpgrade -->|Yes| Modal
    CanUpgrade -->|No| Done

    HasDeal -->|No| Evaluate["Evaluate all active promos"]
    Evaluate --> Winner{"What wins?"}

    Winner -->|"Item deals win"| SilentItem["Silently set discount_amount\non eligible items"]
    Winner -->|"Order deal wins —\nno item discounts to displace"| SilentOrder["Silently apply\nto the order"]
    Winner -->|"Order deal beats\nexisting item discounts"| Modal["Offer the switch\nvia modal"]
    Winner -->|"Nothing qualifies"| Done

    Modal --> Decision{"Customer decides"}
    Decision -->|Apply| ApplyOrder["Switch to order deal\nWipe all item discounts"]
    Decision -->|"No thanks"| Dismiss["Don't ask again\nthis session"]

    SilentItem --> Done
    SilentOrder --> Done
    ApplyOrder --> Done
    Dismiss --> Done

    Done(["Cart reflects best available deal"])
```
