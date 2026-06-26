# Zorgo KDS

Tauri 2 + Next.js 15 (static export) kitchen display. Rides shared `@zorgo` stores; no parallel auth, no parallel order store, no parallel design system.

## Linear flow

```
Boot:       KdsDeviceStore.initialize -> verifyDevice -> resolveSession
              recover existing session if user.metadata.device_id matches
              else fetchDeviceCredentials -> signInWithPassword
              else show <Activation /> -> poll status -> approved -> verify

Live data:  OrderStore.start(locationId) -> postgres_changes on orders -> render
Heartbeat:  LogStore.startHeartbeat -> devices.last_seen + health checks every 60s
Bump:       bumpKitchenOrder(orderId) -> order_status = KITCHEN_DONE (9)
```

## Files

- `lib/deviceAuth.ts` -> Tauri plugin-store (production) or localStorage (browser dev) for device secrets + `devices` lookup.
- `store/kdsDeviceStore.ts` -> device/session auth state machine (Zustand). `components/KdsMount.tsx` drives it: `initialize`, `useKdsActivationPolling`, `useKdsRuntimeStores`, `useKdsHeartbeat`.
- `hooks/useKdsRuntimeStores.ts` / `hooks/useKdsHeartbeat.ts` -> OrderStore/Location/Inventory startup + health-check heartbeat once authenticated.
- `lib/kdsHealthChecks.ts` -> `collectKdsHealthChecks` (device_verified, session_authenticated, location_selected, order_listener_active). Registered as device type `kitchen_display` in `posHealthChecks.ts`.
- `lib/kdsComponents.ts` -> per-item allowed-component resolution (used by OrderCard + aggregation).
- `components/Activation.tsx` -> activation-code screen until the device pairs.
- `components/OrderCard.tsx` -> one ticket; reads `comments` + `selections[].group_name` + `components[]` (already "No X" by OrderStore).
- `components/ItemsPane.tsx` -> static right sidebar: "Items Needed" totals across all visible orders, clock, settings.

## Schema contract

- Reads orders via `@zorgo/universal/store/OrderStore` in `mode: "kitchen"`. Filter: `order_status in (PREPARING, PAID, PARTIALLY_PAID)`.
- Writes `order_status = KITCHEN_DONE (9)` on bump via `OrderStore.bumpKitchenOrder`. POS treats `KITCHEN_DONE` as a past order (see `apps/zorgo_pos/app/hooks/useOrderSections.ts`).
- Device auth uses `app_source = "kitchen_display"` against `apps/zorgo_backend/api/main_service/src/routes/device-auth.ts`.

## Design tokens

Surfaces and palette match `apps/zorgo_site/tailwind.config.ts`:

- `bg-primaryBg` (#1E1E24) - app shell
- `bg-lighterBg` (#32323C) - cards
- `bg-darkerBg` (#151519) - sidebar / panels
- `border-white/10` - hairline borders (matches ztech card morph)
- `text-white/{40,60,85}` - tiered text intensity

OrderCard aging tiers (border + header tint only, surface stays stable):

- `<10m` fresh -> `border-white/10` + `bg-white/[0.04]` header
- `10-20m` aging -> `border-slate-500/45` + `bg-slate-500/10` header
- `>=20m` overdue -> `border-red-500/60` + `bg-red-500/20` header

Typography: Inter via `next/font/google` (see `app/layout.tsx`), exposed as `font-sans`. Use `tabular-nums` for clocks/counts.

Motion: `motion/react` only. Card list uses `opacity + 8px y` enter/exit with `[0.16, 1, 0.3, 1]` easing. No scale-springs, no infinite vibrate.

Settings rhythm mirrors ztech: section label (uppercase, `text-white/40`) -> `bg-lighterBg` rounded card with `divide-y divide-white/5` between rows. Toggle is a Headless UI `Switch` styled inline (same shape as `ToggleRow` in zorgo_site).

## Dev

```
pnpm dev          # Next.js dev server (no Tauri)
pnpm tauri dev    # Tauri shell pointed at the Next dev server
pnpm build        # static export to ./out (consumed by Tauri build)
```

## Android tablet target

Tauri 2 supports Android. Run `pnpm tauri android init` to add the Android target if needed. The static export + Android WebView combination is safe: fetch and Supabase realtime (WebSocket) work. Device secrets and settings cache use Tauri plugin-store in production. Avoid Next.js server features (API routes, middleware, server actions) — none are used today.
