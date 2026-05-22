# Inventory docs

Plain-English explanations of how the inventory system works.

There are four of them.

- DATA_FLOW is a mermaid diagram showing how orders and manual entries move through the system and feed both loops.
- VECTOR_MATH explains how we predict when an ingredient is going to run out.
- NUDGING_MATH explains how we automatically correct the owner's recipe estimates by watching what actually gets used.
- UNITS_RESEARCH explains how we handle the same ingredient being counted differently at different restaurants.

## Running the math simulator

There's a script that spins up a fake restaurant in memory, generates eight weeks of synthetic orders, runs the real production math against them, and prints a pass-or-fail report. It's the closest thing we have to a guarantee that the algorithms behave the way we say they do.

Run it with `pnpm --filter main-service simulate:inventory` from the repo root. It covers seven scenarios: a clean week, noisy data, a one-time outlier event, a low-data startup period, two menu items that always sell together, a step change in demand, and a brand-new menu item being added partway through.
