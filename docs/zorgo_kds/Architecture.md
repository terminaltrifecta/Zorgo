# Zorgo KDS Architecture

The Kitchen Display System (KDS) is a Tauri 2 + Next.js 15 (static export) app that runs on a wall-mounted Android tablet. It is intentionally thin: it rides the same shared `@zorgo` stores the POS uses, so there is no parallel auth, no parallel order system, and no parallel design system. The only net-new store is a small one for device login; everything else is borrowed.

---

## How It Works

### Auth

Lives in `apps/zorgo_kds/store/kdsDeviceStore.ts`, using the shared helper `packages/zorgo/universal/utils/deviceSession.ts`.

On boot the store makes a single 3-way decision:

- Already signed in **as this device**? → keep that session.
- Signed in as someone else, or not signed in but the device is paired? → sign in automatically with the device's stored secret.
- Not paired yet? → show the Activation screen and poll until someone approves it on the website.

This tree when somebody has already set up a device was within the POS sessionStore, however I chose to move it into deviceSession.ts, it's own file, and now the two files share that same logic. that is the only change to POS auth that was made. 

It always uses the one universal `supabase` singleton (never a fresh client), and an `onAuthStateChange` listener silently re-authenticates the device if it ever gets signed out. -Per gio's suggestion

### Order propagation

Lives in the shared `OrderStore` (`packages/zorgo/universal/store/OrderStore.ts`) plus the filter hook `useKdsOrders` (`packages/zorgo/universal/hooks/useKDSOrders.ts`).

`OrderStore` subscribes to Supabase realtime on the `orders` table, refetches any changed order (with its items), and updates the store. `useKdsOrders` filters that down to kitchen tickets (`PREPARING`, `PAID`, `PARTIALLY_PAID`). A 60-second safety refetch catches anything a dropped realtime event might miss. The KDS adds no networking of its own — it just reads and filters the shared store. Really not much to this, it's kind of idiotic like the useKdsOrders hook is like ten lines long genuinely.

### Completing orders

Lives in `OrderStore.bumpKitchenOrder`. A bump sets `order_status = KITCHEN_DONE (9)` — optimistic local update first, then the DB write, with a revert on failure. Because `KITCHEN_DONE` isn't a kitchen status, the ticket immediately drops off the board. The POS treats `KITCHEN_DONE` as a past order.

**Professional opinion — how the POS should treat**: We need a way to alert cashier that an order has been completed by the kitchen - be it just a change in color/status or a new sound, whatever it is that's just how it should be done. Matter of fact we should give that decision to the restaurant owner. It just needs to be differentiated on the POS.

### Shared code we REUSED (to keep the project maintainable)

The KDS reuses these shared stores/utilities as-is rather than reimplementing them:

- `OrderStore` — orders, realtime, and the bump-to-complete action.
- `DeviceSettingsStore` — station settings (wired to Tauri persistence on device).
- `LocationStore` — current location.
- `InventoryStore` — item categories for the settings filter.
- `LogStore` — logging plus the heartbeat/health-check system.
- The universal `supabase` client and the device-health signal builders.

### Shared code we CREATED (to make future dev easier)

New shared code that now lives in `packages/zorgo/universal/` and is used by more than just the KDS:

- `utils/deviceSession.ts` — `resolveDeviceCredentialSession` + `isCurrentDeviceUser`: the device-session decision tree, now shared by both POS (`SessionStore`) and KDS so the two can't drift apart. - mentioned earlier in auth section.
- `InventoryStore.loadCategories` + `categories`, backed by `fetchFranchiseCategories` in `utils/inventoryUtils.ts` — a clean, reusable item-category fetch (used by KDS settings and the website's device-settings page).
- `kitchen_display` heartbeat support in the shared native health registry, so the KDS reports health the same way the POS does (no DB changes required).

### Misc code we CREATED but kept LOCAL to the KDS (on purpose)

These are kitchen-display-only concerns, so they live in `apps/zorgo_kds/` rather than shared code:

- `lib/deviceAuth.ts` + `lib/tauriPersistStorage.ts` — Tauri-specific device-secret and settings storage.
- `lib/kdsCategoryFilter.ts` — filters orders/items by the station's selected item categories.
- `lib/kdsComponents.ts` — expands an item into the components a cook needs to see.
- `lib/kdsMotion.ts` — all card animations in one place (enter/exit, bump/complete shrink, corner nudge), built on `motion/react`.
- `lib/kdsHealthChecks.ts` — the specific checks the KDS reports (device verified, session authenticated, location selected, order listener active).
- View hooks: `useKdsModificationHighlights` (flash a ticket when the POS edits it), `useKdsVoidedOrders` (handle voided tickets gracefully), and the boot hooks `useKdsRuntimeStores` / `useKdsHeartbeat`.

---

## Decisions

### Why we built our own `kdsDeviceStore` instead of reusing the POS `SessionStore`

The POS `SessionStore` carries a lot of POS-only baggage — employees, PINs, clock-in/time tracking, employee-franchise resolution — and it lives in the React Native/Expo world with native secure storage. The KDS needs none of that and runs in Tauri (web), persisting secrets through `plugin-store`. Bending the heavy POS store to also serve the KDS would have added risk to a critical path for no benefit.

So the decision was **share the brain, not the store**: keep a lean KDS-only store that handles just device/session/activation, and extract the actual auth *decision* into the shared `deviceSession.ts` that both stores call. The POS and KDS now provably make the same auth decisions while keeping their own platform- and domain-specific state.

### Why `kdsDeviceStore` is a Zustand store (not a hook/Context)

It started as a `useKdsBoot` hook plus React Context. We converted it to Zustand so it matches the POS's established store-based pattern, makes the boot state machine easier to read, and lets non-component code (boot hooks, listeners) read and drive auth state without prop/Context threading.

### Why the auth decision was extracted to a shared helper

Device-session resolution (recover the current session if it belongs to this device, otherwise discard a foreign session and re-authenticate from the device secret) is identical for POS and KDS. Leaving it inline in each store would have meant a copy-paste that silently drifts over time. The shared helper owns the decision tree and uses dependency injection — each store passes in its own `authenticateDevice` callback and logging hooks, and interprets the result (`recovered` / `reauthenticated` / `unauthenticated`) with its own state shape and telemetry. 

TLDR: keeps shit safe without bending POS sessionStore to do shit it wasn't meant to do.

### Why category filtering moved to item categories via `InventoryStore`

KDS station filtering originally keyed off component categories derived from active orders, which meant the available categories changed with whatever happened to be on screen. Because I wanted the simplest solution known to mankind, I added a single reusable `fetchFranchiseCategories` + `InventoryStore.loadCategories` so the settings list shows the franchise's full, stable set of item categories — and the website's device-settings page reuses the same fetch for consistency.

### Why these utilities stayed local instead of shared

`deviceAuth`/`tauriPersistStorage` are Tauri-platform-specific, and the view hooks (`kdsMotion`, `kdsCategoryFilter`, modification/void highlighting) are kitchen-display presentation concerns. Pushing them into shared code would pollute the shared layer with one app's UI/platform details. They live in `apps/zorgo_kds/` so the shared layer stays focused on cross-app logic.
