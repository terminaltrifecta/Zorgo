# Zorgo Inventory

## Introduction

This doc explains how stock at a store is tracked, how it changes, and what we do with the history afterward.

When a customer orders, the system lowers stock based on the recipe. So the count on the screen is supposed to follow sales, not sit still until someone types a number.

We also add a row to a log every time stock changes for a real reason. That way you can see what happened. The same log is what later features read when they build charts or try to fix recipe weights.

We keep **ingredients** and **components** as two different things because restaurants think that way: what you buy vs what you prep. The menu mostly pulls from components, and components are built from ingredients.

Charts, the recipe updater, and agent alerts all use the same tables in Supabase. We are not keeping three separate copies of inventory.

Agent skills and `agent_alerts` are written up in [agent.md](./agent.md). Below is stock, usage charts, nudging, workers, and where files live.

## Ingredients vs components

**Ingredients** live in `location_ingredients`. This is what you purchase and store. We store weight in grams. If we know how many grams are in a bag or case, the UI can show the friendlier unit.

**Components** live in `location_components`. This is prep or assemblies—what the kitchen produced. When an order goes through, we usually reduce component stock first. The table `component_ingredients` links each component to ingredients and stores **grams per serving**: how many grams of that ingredient one serving of that component is supposed to use.

Because recipes are wired this way, one order can touch components and ingredients in a single flow without forcing the whole restaurant into a single “kind” of item.

## Transactions

Whenever stock changes for a real reason, we **add** a new row to **`inventory_transactions`**. Examples: a sale (`order_deduction`), someone fixed the count (`manual_correction`), a delivery (`supplier_delivery`), a restock (`manual_restock`).

**Why we do that.** First, the app can show history. Second, those rows mark moments when we trusted the level—right after a delivery, a restock, or a correction.

**What we do with that.** Pick two such moments in time. In between, we can measure how many grams of an ingredient actually left the shelf. We can also add up what sold on the menu in that same window and translate that to “expected” gram usage using the current recipe. If reality and the recipe disagree over many windows, we have a case for changing **`grams_per_serving`**. That process is **nudging**.

We do not need a separate analytics database for that. The transaction list is the main record.

## Usage over time (Analytics charts)

A background job reads **`order_deduction`** rows. For each store and each tracked item, it totals usage **per 30 minutes** and saves that series in **`usage_vectors`**.

The Inventory **Analytics** tab reads `usage_vectors` to draw “when was it busy” style charts.

This job does not change recipes. Nudging does not use this table for its math. We keep those jobs apart so chart code stays simple and recipe code stays simple.

## Nudging (updating grams per serving)

**Goal:** improve **`component_ingredients.grams_per_serving`** when we have enough history.

**Step 1 — Pick an ingredient at a store.** Read its `inventory_transactions` in time order.

**Step 2 — Cut time into pieces.** Start from events like deliveries, restocks, and corrections. The space between two such events is one **piece** (one time range).

**Step 3 — For each piece, actual usage.** Measure how many grams of that ingredient went down over that range (from the transaction history and stock levels at the boundaries).

**Step 4 — For the same piece, sales.** Using orders at that store, add up how many servings of each component sold in that same range (via `order_item_components`).

**Step 5 — Regression.** We treat “servings per component” as inputs and “grams used” as the outcome and run a linear regression. The fitted weights become new **grams per serving** per component for that ingredient.

**Why we skip prep-ahead components.** Batch prep does not behave like line cooking. Mixing it in would skew the regression, so those components are left out.

**What gets written.** If we accept a new value, we update `component_ingredients`. We also add a row to **`serving_size_transactions`** with **`source: algorithmic`** so there is a written record of the change.

**Why often nothing changes.** Maybe there are not enough time ranges. Maybe the math does not produce a stable answer. Maybe the new number is too close to the old one and we skip to avoid noise. All of that is normal.

Code: `apps/zorgo_backend/api/main_service/src/inventory/nudging.ts` and the daily worker in `src/inventory/workers/nudgingWorker.ts`.

## Stock updates when two things happen at once

The app sends the stock level it thinks is current. The server only applies the update if **the database still has that same current level**.

If a sale happened in between, the numbers no longer match. The update is rejected. The user refreshes and tries again. So a sale and a manual count do not blindly replace each other.

## Agent pieces that use inventory

Inventory Management and the agent use the same tables.

**inventory-alert** — low-stock alerts for managers or workers depending on channel.

**ingredient-unit-setup** — asks how product arrives (cases, bags), stores gram conversion so the UI can show natural units.

On Tech, `AgentAlertStore` and `AgentAlertsDialog` in `zorgo_site` load alerts and send answers to the agent API. POS can hook into **`pos`** or **`both`** channels when you build it. More detail in **agent.md**.

## Who needs what to run

**main_service** needs Supabase. It serves the HTTP API and runs deduction when orders are processed.

**Inventory workers** (`pnpm dev:inventory-workers` in main_service) need **`DATABASE_URL`** and Supabase so pg-boss can run scheduled work: usage totals for charts, daily nudging, serving-size init, and similar.

**agent_service** needs the same kind of database access for cron skills and for adding rows to **`agent_alerts`**.

**zorgo_site** calls the inventory APIs for IM. Alerts use **`AgentAlertStore`** from `@zorgo` and **`AGENT_URL`**.

**zorgo_pos** can follow the same pattern for worker-facing alerts when wired up.

## Where the code lives

- `apps/zorgo_backend/api/main_service` — `src/inventory/`, `src/routes/inventory.ts`, `src/scripts/` (verify and demo scripts).
- `apps/zorgo_backend/api/agent_service` — `src/skills/inventoryAlert/`, `src/skills/ingredientUnitSetup/`, `src/scripts/alertDemo.ts`.
- `apps/zorgo_site` — `app/(dashboard)/inventory/`, `components/AgentAlertsDialog.tsx`.
- `packages/zorgo/universal` — `store/AgentAlertStore.ts`.

## Running locally

Set **`SUPABASE_URL`**, **`SUPABASE_SECRET_KEY`**, and **`DATABASE_URL`** on any process that runs workers or agent. Agent often loads **`main_service/.env` first**; see `agent_service/src/loadEnv.ts`.

- `pnpm dev` in **main_service** for the HTTP API.
- `pnpm dev:inventory-workers` in **main_service** so chart rollups and scheduled nudging run in the background.
- `pnpm dev` in **agent_service** for `/alerts` and cron skills.

## Handy commands

Read-only checks (default test location name Jacob unless you set env vars):

```bash
cd apps/zorgo_backend/api/main_service
pnpm verify:inventory
pnpm verify:nudging-vectors
```

Run nudging once with extra terminal output. This **can change** the database. Use a normal dev setup (including Redis) like when you run the main API locally:

```bash
NUDGE_DEMO=1 pnpm demo:nudging
```

Run one inventory alert all the way through. The script briefly changes a threshold, runs the trigger, then puts things back. You need agent env vars set:

```bash
ALERT_DEMO=1 pnpm demo:alerts
```

From repo root or main_service, `demo:alerts` runs the script inside **agent_service**.

Optional: `VERIFY_RUN_NUDGING=1 pnpm verify:nudging-vectors` runs nudging once without the demo script’s extra printing.

## Deployment

Run **main_service**, **inventory workers**, and **agent_service** against one shared Postgres (pg-boss) and Supabase. The chart rollup job runs about every 30 minutes. Nudging runs about once per day after workers start. Agent cron skills only run for franchises that turned the skill on in **`agent_skill_config`**.
