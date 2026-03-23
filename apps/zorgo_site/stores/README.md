# Zorgo Site Stores

This directory holds app-specific Zustand stores for the zorgo_site app.

## Current layout

- **`slices/MenuManagementStore.ts`** — Composes `@zorgo/universal/store/MenuStore` and adds app-specific menu management (categories, items, variants, etc.).

## Dashboard metrics

Dashboard metrics (timeseries, tables, detail panel) do not use a local store. They use the **`useMetric`** hook from `@zorgo`, which is backed by **TelemetryStore** in `packages/zorgo/universal/store/TelemetryStore.ts`. Request params (date range, location, metric id) are built in the dashboard page and passed to `useMetric`; the shared store handles loading, caching, and errors.

## Adding new app-specific state

For new features that need shared state in zorgo_site:

1. Prefer using a store from `@zorgo/universal/store` when it fits (e.g. LocationStore, OrderStore, TelemetryStore).
2. If you need app-only state, add a new file under `stores/` or `stores/slices/`, and compose or call into the universal stores as needed (see `MenuManagementStore` as the pattern).
