# Payment Flow

## Flowchart

```mermaid
flowchart TD
    START(["Paying for Order"])

    UNPAID["Order Unpaid\nFull balance due"]
    PARTIAL["Order Partially Paid\nRemaining balance due"]

    MAIN["Payment Options\nBalance · Pay with Card · Pay with Cash · Split Payment · Print Bill · Skip"]

    TIP["Tip Selection\nPick a tip for this card charge"]

    COLLECT["Collecting Card Payment\nStripe terminal reads the card"]

    SPLIT["Pick Split Amount\nFull · Half · Custom\nCapped at remaining balance"]

    PAY_TYPE["Pick Payment Type\nSame as Payment Options — Split button is hidden"]

    CASH["Cash Tender\nEnter the bills the customer hands over"]

    CHANGE["Change Due\nShow change owed to customer"]

    DONE{Fully paid?}

    HOME(["Home / Menu"])

    START --> UNPAID & PARTIAL
    UNPAID & PARTIAL --> MAIN

    MAIN -- "Pay with Card" --> TIP
    TIP -- "Continue" --> COLLECT
    COLLECT -- "Cancelled" --> MAIN
    COLLECT -- "Success" --> DONE

    MAIN -- "Pay with Cash" --> CASH
    CASH -- "Exact or underpaid" --> DONE
    CASH -- "Overpaid" --> CHANGE
    CHANGE -- "Done" --> DONE

    MAIN -- "Split Payment" --> SPLIT
    SPLIT -- "Confirm amount" --> PAY_TYPE
    PAY_TYPE -- "Pay with Card" --> TIP
    PAY_TYPE -- "Pay with Cash" --> CASH

    DONE -- "Yes" --> HOME
    DONE -- "No — balance remains" --> MAIN
```

---

## Files

The entire flow lives inside `apps/zorgo_pos/app/payment/`. The controller (`index.tsx`) owns all state and data — the components below are purely presentational.

| File | Role | Props |
|------|------|-------|
| `index.tsx` | State machine + data fetching. Renders the right screen based on current state. | *(URL param)* `orderId` |
| `_components/PaymentOptionButtons.tsx` | Payment options on the main screen. Omit `onSplit` to hide the Split Payment button. | `onCash` · `onCard` · `onSplit?` · `onPayLater` · `onPrintBill` |
| `_components/SplitAmountPicker.tsx` | How much of the bill is this person paying? Extensible for future split options. | `remaining: number` · `onConfirm: (amount) => void` |
| `_components/AmountPicker.tsx` | Cash tender. How much cash is the customer handing over? Shows bill denomination presets. | `total: number` · `onConfirm: (amount) => void` |
| `_components/TipSelection.tsx` | Tip picker for card charges. Writes selected tip to CartStore. | `subtotal: number` |
| `_components/CollectingPayment.tsx` | Stripe terminal UI. | `clientSecret` · `amount` · `onSuccess` · `onCancel` |
| `_components/ChangeDue.tsx` | Shows change owed after a cash overpayment. | `cashGiven: number` · `total: number` · `onDone: () => void` |

**Removed:** `Complete.tsx` — on full payment, `index.tsx` navigates directly to Home.
