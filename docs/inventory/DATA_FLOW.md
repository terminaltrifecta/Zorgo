# Data flow

How an order or a manual entry moves through the system, and how the system uses that data to predict runouts and correct itself.

```mermaid
flowchart TD
  Start([Something happens to stock])

  Start --> O1["A customer places an order"]
  Start --> O2["The owner taps Restock on an ingredient card"]
  Start --> O3["The owner manually corrects the stock count"]
  Start --> O4["A supplier delivery is recorded"]

  O1 --> R1["The system looks up each menu item's recipe<br/>and subtracts the right grams of every ingredient"]
  O2 --> R2["The owner's restock amount is added to current stock"]
  O3 --> R3["Current stock is overwritten with what the owner counted"]
  O4 --> R2

  R1 --> LOG[("Every change is logged in one place,<br/>with what happened, how much, and when")]
  R2 --> LOG
  R3 --> LOG

  LOG --> LOOP1
  LOG --> LOOP2

  subgraph Predict["Prediction loop · runs every 30 minutes"]
    LOOP1["Group recent orders by which<br/>half-hour of the week they fell in"]
    LOOP1 --> LOOP1B["Update the running average for that<br/>half-hour, mostly trusting the past<br/>but giving recent days more weight"]
    LOOP1B --> VEC[("A weekly usage pattern for every ingredient:<br/>'Tuesday 12:30 PM typically uses 800g of beef'")]
  end

  subgraph Correct["Self-correction loop · runs nightly"]
    LOOP2["Pick two restock or correction events.<br/>Between them we know exactly how many grams<br/>of each ingredient disappeared,<br/>and how many of each menu item sold."]
    LOOP2 --> LOOP2B["Solve for the most likely<br/>recipe that explains the data"]
    LOOP2B --> LOOP2C{"Does the new recipe<br/>differ from the owner's<br/>setup by more than 10%?"}
    LOOP2C -->|yes| LOOP2D["Update the recipe"]
    LOOP2C -->|no| LOOP2E["Leave it alone"]
    LOOP2D --> RECIPE[("Each menu item's grams-per-serving,<br/>now closer to reality")]
  end

  RECIPE -. "feeds back into the<br/>order recipe lookup" .-> R1

  VEC --> UI
  RECIPE --> UI
  LOG --> UI

  UI["The owner sees on each card:<br/>current stock · hours until empty · low/medium/good"]

  UI --> ALERT{"Did stock drop<br/>below threshold?"}
  ALERT -->|yes| ALERT2["The agent pings the owner<br/>so they can confirm or correct"]
  ALERT2 -. "owner's response<br/>becomes a new entry" .-> Start
```

## Walkthrough

**1. Something happens to stock.** Either a customer ordered food, the owner topped something up, the owner counted what's actually there, or a supplier delivery was logged.

**2. Stock changes.** For an order, the system finds each menu item's recipe and subtracts the right number of grams from each ingredient that goes into it. For a restock or delivery, the amount is added on. For a correction, the stock value is overwritten with whatever the owner counted.

**3. The change is logged.** Every single one of these movements lands in one transaction log. This log is the single source of truth — both background loops feed off it.

**4a. Prediction loop fires every thirty minutes.** It looks at the orders that just happened, figures out which half-hour of the week they fell in (Tuesday 12 to 12:30 PM, for example), and updates a running average for that slot. Recent days count more than ancient ones, so a real change in demand catches up within a couple of weeks. The output is a weekly heartbeat for every ingredient — "this is how much beef we typically use at this exact time of week."

**4b. Self-correction loop fires nightly.** It picks pairs of restock or correction events from the log. Between any two of those, we know exactly how many grams of each ingredient disappeared and how many of each menu item sold during that window. With enough of those windows, the math can solve for the most likely recipe — how many grams of beef actually go into each burger, each taco, each chili. If the answer disagrees with what the owner originally typed in by more than ten percent, we update the recipe. The next order to come through then deducts the corrected amount, which feeds cleaner data back into both loops. The system tightens itself.

**5. The owner sees a card per ingredient.** It shows current stock, how many hours or days until it runs out (computed by walking the weekly heartbeat forward from now), and a green/yellow/red pill.

**6. If stock crosses below the threshold, the agent pings the owner.** They can confirm "yes that's right, just restock soon" or correct it "no I just counted, it's actually X." Their answer becomes a new entry in the log, and the loops above use it like any other event.

## Where each piece lives in the code

- order placement and recipe deduction — `apps/zorgo_backend/api/main_service/src/routes/create-order.ts` and `inventory/deduction.ts`
- manual restock and correction routes — `apps/zorgo_backend/api/main_service/src/routes/inventory.ts`
- prediction loop — `apps/zorgo_backend/api/main_service/src/inventory/workers/usageVectorWorker.ts` and `inventory/math/vector.ts`
- self-correction loop — `apps/zorgo_backend/api/main_service/src/inventory/workers/nudgingWorker.ts`, `inventory/nudging.ts`, and `inventory/math/regression.ts`
- forecast endpoint that powers the cards — `apps/zorgo_backend/api/main_service/src/routes/inventory.ts`
- low-stock agent skill — `apps/zorgo_backend/api/agent_service/src/skills/inventoryAlert/`
