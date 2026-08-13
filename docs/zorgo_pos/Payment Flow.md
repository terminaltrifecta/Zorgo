# Payment Flow

## Flowchart

```mermaid
flowchart TD
    START(["Paying for Order"])

    MAIN["Payment Options\nBalance · Pay with Card · Pay with Cash · Split Payment · Print Bill · Skip"]

    TIP["Tip Selection\nPick a tip for this card charge"]

    COLLECT["Collecting Card Payment\nStripe terminal reads the card"]

    SPLIT["Pick Split Amount\nFull · Half · Custom\nCapped at remaining balance"]

    PAY_TYPE["Pick Payment Type\nSame as Payment Options — Split button is hidden"]

    CASH["Cash Tender\nEnter the cash the customer hands over"]

    OUTCOME["Outcome\nPaid in full · Change due · Balance remaining · Declined"]

    HOME(["Home / Menu"])

    START --> MAIN

    MAIN -- "Pay with Card" --> TIP
    TIP -- "Continue" --> COLLECT
    COLLECT -- "Cancelled" --> MAIN
    COLLECT --> OUTCOME

    MAIN -- "Pay with Cash" --> CASH
    CASH --> OUTCOME

    MAIN -- "Split Payment" --> SPLIT
    SPLIT -- "Confirm amount" --> PAY_TYPE
    PAY_TYPE -- "Pay with Card" --> TIP
    PAY_TYPE -- "Pay with Cash" --> CASH

    OUTCOME -- "Paid in full" --> HOME
    OUTCOME -- "Balance remaining / change taken" --> MAIN
    OUTCOME -- "Declined: retry card" --> TIP
    OUTCOME -- "Declined: take cash" --> CASH
    OUTCOME -- "Declined: other options" --> MAIN
```

---

## Who owns the balance

The server does. Every payment mutation returns `{ orderTotal, amountAlreadyPaid, remainingBalance, isFullyPaid }`, and the client renders those numbers rather than deriving its own. `getAmountAlreadyPaid` in `packages/zorgo/universal/utils/priceUtils.ts` is the single definition of "paid" — used by the POS, both payment routes, and the webhook. **Tips are excluded**: a tip is money for the server, not payment toward the food.

Before an order exists the client falls back to a local estimate from `CartStore` so the first render is instant; the server's number wins as soon as it arrives.

## Partial payments

A partial payment is not a special case. Anything that leaves `remainingBalance > 0` — a declined split leg, a short cash tender, a deliberate half payment — lands on the same outcome screen showing the balance, and returns to the main options to collect the rest.

Cash applies only what was physically handed over (`tenderedCents` caps the applied amount), so a short tender leaves a real balance instead of silently marking the order paid and inflating the drawer count.

## Files

The flow lives in `apps/zorgo_pos/app/payment/`. `index.tsx` renders the current step; `hooks/usePaymentFlow.ts` owns the transitions and server calls.

| File | Role |
|------|------|
| `index.tsx` | Renders the screen for the current step |
| `hooks/usePaymentFlow.ts` | Transitions, server calls, balance reconciliation |
| `store.ts` | Current step + server balance. Lives outside the screen so the customer display can read it |
| `_components/PaymentOptionButtons.tsx` | Payment options. Omit `onSplit` to hide the Split Payment button |
| `_components/AmountPicker.tsx` | Cash tender and split amount. `max` caps the entry (split only — cash must allow overpayment) |
| `_components/TipSelection.tsx` | Tip picker for card charges. Percentages are of the leg being charged, not the whole balance |
| `_components/CollectingPayment.tsx` | Stripe terminal UI |
| `_components/PaymentOutcome.tsx` | All four results. Decline recovery is derived from the failure's `phase` |

## Customer display

`components/CustomerDisplay/Viewport.tsx` mounts in the root layout and reads `payment/store.ts` for the current step and balance. It shows split progress, change due, and approval on both cash and card.

## Idempotency

Cash charges post a client-generated `idempotencyKey` as `charge_id`, backed by a partial unique index. The client retries on network failure; a retry of an applied tender returns the original charge instead of settling a second one.
