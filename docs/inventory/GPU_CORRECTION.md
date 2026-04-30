# Grams-per-unit self-correction

The system learns the real weight of a unit (a bag, a head, a case) from how the owner actually restocks and recounts.

## When it fires

Only when there is a clean window: a restock by unit count, then a correction, with no orders, waste, batch prep, or other restocks in between. This is the only situation where the math is unambiguous.

## What it does

When that window is found, the new grams-per-unit is just:

```
implied = (correction stock minus pre-restock stock) divided by number of units restocked
```

Then we move the saved value a fifth of the way toward that number, capped at twenty percent change per update. So one weird recount can never swing the value wildly.

## Why this only touches grams-per-unit

In the clean window there are no orders, so recipe data is not involved at all. In a window with orders, this correction does not fire, so it cannot leak into recipe nudging.

## Audit

Every change is written to the `gpu_corrections` table with the prior value, the implied value, the applied value, the number of units, the delta, and links to the two transactions. You can always reconstruct why a unit weight changed.
