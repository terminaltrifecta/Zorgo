# zorgo_pos — File Structure Reference

A React Native / Expo Router POS (Point of Sale) tablet app for restaurant staff. Locked to landscape orientation. Connects to Supabase for real-time order data, Stripe Terminal for card payments, and Star printers for receipt printing.

---

## Top-level config files

| File | Purpose |
|---|---|
| `app.json` | Expo app config — app name, bundle identifier, icons, splash screen, permissions, plugins |
| `package.json` | NPM dependencies and scripts |
| `tsconfig.json` | TypeScript compiler config; references `@zorgo/universal` and `@zorgo/native` path aliases |
| `metro.config.js` | Metro bundler config — wires up NativeWind and the monorepo package symlinks |
| `babel.config.js` | Babel config for Expo |
| `tailwind.config.js` | Tailwind/NativeWind config — defines the custom color palette (`primaryBg`, `darkerBg`, `lighterBg`, `primary`, `faintWhite`, etc.) |
| `postcss.config.js` | PostCSS config required by NativeWind |
| `eslint.config.js` | ESLint rules for the app |
| `expo-env.d.ts` | Expo environment type declarations |
| `nativewind-env.d.ts` | NativeWind type shims so `className` is valid on RN components |

---

## `app/` — Expo Router file-based navigation

### Root

| File | Purpose |
|---|---|
| `app/_layout.tsx` | **Root layout.** Wraps the entire app. Mounts `<StripeContext>` (Stripe Terminal provider), a `<Stack>` navigator, the persistent `<Mount>` component, and `<ModalMounter>`. Derives CSS variables from `BrandingStore` so the color theme is reactive. |
| `app/index.tsx` | **Orders screen (home).** Displays active or completed orders as a horizontal `FlatList` of `OrderSummary` cards. Handles OrderStore hydration, date-range fetching, Active/Completed toggle, calendar date picker, and the "New Order" button that resets the cart and navigates to `/menu`. |
| `app/menuold.tsx` | Legacy/unused copy of the menu screen. Kept for reference. |

---

### `app/components/` — Shared / persistent UI

| File | Purpose |
|---|---|
| `Mount.tsx` | **App lifecycle manager.** Rendered outside the Stack so it is **always mounted**. On startup: requests Bluetooth/location permissions, initializes `SessionStore` (auth), `DeviceStore`, `LocationStore`, `LogStore`, `PrinterStore` (Star manager). Reactively starts `MenuStore`, `BrandingStore`, `ReceiptStore` when `franchiseId` is available, and `OrderStore` when `locationId` is available. Also monitors incoming orders to auto-enqueue them to the print queue and play a notification sound. Renders a hidden off-screen `<Receipt>` component for the print pipeline. |
| `ModalMounter.tsx` | **Global modal system.** Renders as an absolute full-screen overlay outside the Stack. Reads the modal stack from `ModalStore` and renders the top-most modal. Also exports imperative helpers: `openVariantSelectionModal`, `openRuleSelectionModal`, `openEditItemModal`, `openReceiptPreviewModal`, `openCustomAmountModal`, `openPhoneInputModal`, `openNameInputModal`. |
| `OrderSummary.tsx` | Card component for a single order. Shows customer name, order ID, type (Dine In / To Go), due time, line items with rule selections, total, and a scroll-down indicator. Has a floating "Complete" checkmark button for active orders. Tapping `⋮` opens `OrderInfoModal`. |
| `MenuItem.tsx` | Pressable tile for a menu item on the menu screen. Displays item name and starting price (min variant price). Also renders an invisible placeholder tile to fill grid rows to a multiple of 3. |
| `BackButton.tsx` | Absolute-positioned X/close button (top-right, safe-area-aware). Used on every non-home screen and inside `ModalMounter`. |
| `Navbar.tsx` | **Legacy navbar.** No longer used in the current layout — replaced by inline navigation elements. Kept in the repo. |
| `CalendarModal.tsx` | Date picker modal for the Completed orders view. Supports day-pick and month-pick pages, year navigation, and resets. On selection it sets `startDate`/`endDate` in `OrderStore` and re-fetches orders. |

---

### `app/components/modals/` — Modal content components

All rendered by `ModalMounter` as full-screen overlays pushed onto the `ModalStore` stack.

| File | Purpose |
|---|---|
| `RuleComponentsModal.tsx` | **Item customization modal.** The main order-building UI. Handles variant selection (if multiple), rule groups (required/optional selections up to `max_selection`), default ingredient toggling, special instructions, quantity incrementer, and Add to Cart / Update / Delete from cart. Persists in-progress state to `ModalStore.workingData` so navigating away and back preserves selections. |
| `VariantModal.tsx` | Variant selection step (older entry point). Auto-advances to `RULE_SELECTION_MODAL` if only one variant exists. Mostly superseded by the variant step inside `RuleComponentsModal`. |
| `OrderInfoModal.tsx` | Detail sheet for an existing order (opened from `OrderSummary`). Shows due/order time, customer info, order method, dining destination. Action buttons: Print (enqueues to printer), Pay (navigates to `/payment`), Complete (marks order done). Uses React Native `<Modal>` with a transparent backdrop. |
| `PhoneInputModal.tsx` | Collects customer phone number via a numeric pad (`NumericInputPad`). Looks up existing customer in DB; if not found, opens `NameInputModal`. Has a "Skip" option that sets an anonymous customer. |
| `NameInputModal.tsx` | Collects first name for new customers after phone lookup misses. Creates the customer in the DB via `CartStore.createCustomer()`. |
| `CustomAmountInputModal.tsx` | Free-form numeric input modal. Used for custom tip amounts and potentially other dollar amounts. Validates input and calls an `onConfirm(amount)` callback. |
| `ReceiptPreviewModal.tsx` | Shows a live preview of the receipt using a test order, rendered by the shared `<Receipt>` component. Has a "Print Receipt" button that sends the test order to the print queue. |
| `modals/_components/OptionButton.tsx` | Reusable toggle button for rule selections. Renders component options, rule items, or default ingredient toggles with "Removed" strike-through state. |
| `modals/_components/index.ts` | Re-exports `OptionButton`. |

---

### `app/menu/` — Menu / order-building screen

| File | Purpose |
|---|---|
| `menu/index.tsx` | **Menu screen layout.** Split-pane: left 3/4 is `Items` + `SearchBar`, right 1/4 is `Cart`. Owns the order-creation flow: "Add Order" (creates and returns to home) and "Continue" (creates and navigates to `/payment`). Prompts for phone number if no customer is set. |
| `menu/old.index.tsx` | Legacy version of the menu screen. Unused. |
| `menu/components/Items.tsx` | Renders the full menu as a single virtualized `@shopify/flash-list` of all categories (flattened into per-category headers + 3-column item rows). Filters by `searchText`. Reports the top-most visible category to the parent (scroll → strip sync) and jumps to a category header when the parent sets `scrollTarget` (strip tap → scroll). The FlashList is rendered via `React.createElement` so its `ref` survives the NativeWind JSX transform. Placeholder tiles fill incomplete rows. |
| `menu/components/Cart.tsx` | Cart sidebar. `FlatList` of `CartItem` rows (each tappable to open `RuleComponentsModal` in edit mode). Bottom actions: customer/phone button, Dine In/To Go toggle, Continue button showing subtotal. |
| `menu/components/Search.tsx` | Search text input + horizontal category filter pills. Calls parent's `setSearchText` and `onSelectCategory`. Auto-scrolls the pill strip (via a `createElement` `FlatList` ref) to keep the selected category on screen as the selection changes. |

---

### `app/payment/` — Payment flow

| File | Purpose |
|---|---|
| `payment/index.tsx` | **Payment screen.** Reads `orderId` from URL params, resolves it to an order from `OrderStore`. Manages a local `pageState` FSM: `awaiting_action` → `choose_cash_amount` or `collecting_payment`. Shows total. Renders `PaymentOptionButtons` (Cash / Card), `CashPaymentButtons`, or delegates to `PaymentCollection`. On cash payment, opens the cash drawer and shows change-due screen. |
| `payment/_components/PaymentCollection.tsx` | **Card payment screen.** Drives the Stripe Terminal collect-payment flow via `StripeStore.collectPayment()`. Uses `useFocusEffect` to reset payment status on focus and guards against double-starts with a `hasStartedPaymentRef`. Watches `paymentStatus` and navigates to `/payment/success` or `/payment/failure`. Shows tap-to-pay graphic and, in simulated mode, Simulate Success / Fail buttons. |
| `payment/_components/TipSelection.tsx` | Tip selection UI (20%, 15%, 10%, Custom). Sets `CartStore.selectedTip`. Currently unused in the active payment flow (tip step was removed from the payment screen). |
| `payment/success.tsx` | Green success screen. Auto-redirects to home after 3 s (clears timeout on unmount). Tapping anywhere also navigates home. Resets the cart. |
| `payment/failure.tsx` | Red failure screen. "Try Again" re-navigates to `/payment?orderId=…`; "Cancel" resets cart and goes home. |

---

### `app/(tabs)/settings/` — Settings screen

| File | Purpose |
|---|---|
| `settings/index.tsx` | **Settings screen.** Left sidebar of pages (Store Status, Preferences, Account, Location, Printers); right panel renders the active one. Store Status is the default once a location is selected. Accepts `?page=<id>` to deep-link. |
| `settings/_components/StoreStatusSettingsPage.tsx` | **Store Status.** Force close (confirmed before closing) and the delivery pause for the selected location, via `useStoreStatus`. The delivery switch only renders for franchises that deliver at all. |
| `settings/_components/PreferencesSettingsPage.tsx` | Per-device preferences: where to land after placing an order, require a table for dine-in. |
| `settings/_components/SwitchRow.tsx` | Label + description + `Switch` row (spinner while saving). Used by Store Status and Preferences. |
| `settings/_components/AccountSettingsPage.tsx` | Device/session account state. |
| `settings/_components/LocationSettingsPage.tsx` | Lists available locations from `LocationStore` in a `ListSelect`. Tapping a location calls `setSelectedLocation`. |
| `settings/_components/PrinterSettingsPage/` | Printer discovery and per-printer config. |
| `settings/_components/ListSelect.tsx` | Reusable bordered list with highlighted selected item. |
| `settings/_components/ReaderSettingsPage.tsx`, `CashManagementPage.tsx`, `RevenueReportPage.tsx`, `DebugPage.tsx` | Not in the sidebar. |

### `app/hooks/` — POS hooks (selected)

| File | Purpose |
|---|---|
| `useStoreStatus.ts` | Selected location's force close / delivery pause, plus setters that write through `LocationStore.setLocationStatus` (→ `PATCH /locations/:id/status`). Also drives the status bar's "Store closed" / "Delivery paused" pill. |
| `usePosLocationAccess.ts` | Loads the device's location and re-reads it every 60s so a switch flipped on another register shows up here. |

---

### `app/config/`

| File | Purpose |
|---|---|
| `config/environment.ts` | Exports `config` object with `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `APP_NAME`, `VERSION`. Falls back to hardcoded defaults if env vars are absent. |

---

## `lib/` — Local helpers and test data

| File | Purpose |
|---|---|
| `lib/rescheduleTime.ts` | Pure rules behind the order time editor (start point for overdue orders, allowed steps, shift label). Tested in `rescheduleTime.test.ts`. |
| `lib/mockOrders.ts` | Array of hardcoded `Order` objects used during development/testing. |
| `lib/mockRules.ts` | Array of hardcoded rule/modifier objects used during development/testing. |

---

## `ios/` and `android/`

Native project directories generated and managed by Expo. Do not edit manually unless using a custom native module that requires it. `android/app/build/` contains compiled output and should not be committed.

---

## Key external packages (from `@zorgo/`)

These are monorepo packages (`packages/zorgo/`) consumed by the app:

| Import path | What it provides |
|---|---|
| `@zorgo/universal/store` | `OrderStore`, `CartStore`, `MenuStore`, `BrandingStore`, `LocationStore`, `ReceiptStore`, `ModalStore`, `LogStore` — all Zustand stores shared across platforms |
| `@zorgo/native/store` | `SessionStore`, `PrinterStore` (Star), `StripeStore`, `DeviceStore` — native-only Zustand stores |
| `@zorgo/native/utils` | `supabase` client, `stripeContext` (Stripe Terminal React Native context + `useTerminal` hook) |
| `@zorgo/native/components` | `Receipt`, `AnimatedButton`, `NumericInputPad`, `ModalBase` — shared native UI components |
| `@zorgo/universal/interfaces` | TypeScript interfaces: `Order`, `OrderItem`, `Customer`, `ItemVariant`, `Rule`, `RuleComponent`, `RuleItem`, `Component`, etc. |
| `@zorgo/universal/utils` | `priceUtils` (`calculateOrderTotal`, `calculateItemPrice`), other shared utilities |

---

## Navigation map

```
/ (index)           — Orders list (home)
  └─ /menu          — Menu + Cart (item selection)
  └─ /payment       — Payment options (cash or card)
        └─ /payment/success
        └─ /payment/failure
  └─ /settings      — Settings (sidebar nav)

Always-mounted (outside Stack, never unmounted):
  Mount             — App lifecycle / subscriptions
  ModalMounter      — Full-screen modal overlay system
```
