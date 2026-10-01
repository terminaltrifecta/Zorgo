# Delivery

How delivery orders work end to end: configuration, address capture, pricing,
validation, and display.

## Mental model

Delivery is an **order type** (`ORDER_TYPE.DELIVERY = 3`), not a separate flow. A
delivery order is an ordinary order that additionally carries:

| Field | Meaning |
|---|---|
| `delivery_address` | Single-line address, free text. What gets printed. |
| `delivery_lat` / `delivery_lng` | Coordinates from the Places selection. Null when typed freehand. |
| `delivery_fee` | Cents, computed server-side at order time. Included in `total`. |

All three are **snapshots**. They record what was true when the order was placed, so
a later config change or address correction cannot rewrite history. This is the same
reasoning as `service_fee` being stored rather than recomputed on read.

Two rules govern almost everything below:

1. **The server is the authority on money.** Clients display prices; they never set them.
2. **Coordinates travel with the address.** They are never set independently.

---

## 1. Configuration — who delivers, and on what terms

**Where:** `packages/zorgo/universal/franchiseFeatureConfigs.ts`

Delivery settings live in the `franchise_feature_config` table under
`feature = 'delivery'` — a jsonb blob, so adding a field needs no migration.

```ts
DeliveryConfig = {
  does_deliver,               // master switch
  catering_only,              // narrows does_deliver to catering orders
  delivery_fee_cents,         // flat fee
  max_delivery_radius_miles,  // enforced radius
  cents_per_mile,             // NOT WIRED — see Known gaps
  delivery_minutes,           // quoted delivery time; defaults to 45
}
```

### Why `catering_only` exists

Some franchises deliver only for catering. Modelling that as a second boolean
narrowing the first keeps one concept ("do we deliver?") with a qualifier, rather
than splitting delivery into two features that drift apart.

### Pausing delivery at a location

`does_deliver` answers "does this franchise deliver at all." Staff also need a
same-day "not right now" (drivers are out, kitchen is slammed) that doesn't throw away
the franchise's configuration. That is `locations.delivery_paused`, flipped from the
POS under **Settings → Store Status**, right next to force close.

| Switch | Lives on | Who flips it | Means |
|---|---|---|---|
| `does_deliver` | `franchise_feature_config` (delivery) | dashboard | the franchise offers delivery |
| `delivery_paused` | `locations` | POS, any time | this location isn't taking delivery right now |
| `force_close` | `locations` | POS, any time | this location isn't taking customer orders at all |

The POS shows the delivery switch only when `isDeliveryConfigured(config)` — a
franchise that doesn't deliver never sees a control that does nothing.

### How to use it

**Never read `does_deliver` or `delivery_paused` directly.** Call the predicate:

```ts
isDeliveryAvailable(config, { isCatering, location })  // → boolean
```

This is the single place the rule lives. Reading the raw fields at a call site is how
you end up with three subtly different versions of "can we deliver."

---

## 2. The cart seam — recording an address

**Where:** `packages/zorgo/universal/store/CartStore.ts`

```ts
setDeliveryAddress(address: string | undefined, coords?: { lat, lng } | null)
```

One setter for both values, deliberately. If coordinates had their own setter, an
address could be replaced while stale coordinates from the *previous* address
survived — and the order would validate against, and potentially be driven to, the
wrong place. Because they move together, that state is unrepresentable.

Behaviour worth knowing:

- Blank or whitespace-only address → stored as `undefined`, never `""`.
- New address with no coords → coordinates cleared, not carried over.
- Switching order type away from delivery → address and coords both cleared.

---

## 3. The consumer seam — `useDelivery()`

**Where:** `packages/zorgo/universal/hooks/hooks.ts`
**Exported from:** `@zorgo/next` automatically (`export * from hooks`)

This is the hook UI code should use. It returns a **decision**, not raw config:

```ts
const {
  available,        // isDeliveryAvailable already applied, including the location's pause
  configured,       // the franchise delivers at all (true even while paused)
  paused,           // this location has delivery paused
  feeCents,
  maxRadiusMiles,
  centsPerMile,
  searchBias,       // { lat, lng, radiusMiles } for address search, or null
  checkAddress,     // (coords) => { inRange, miles }
  setDeliveryAddress,
} = useDelivery({ isCatering });
```

The POS uses this hook too (`BottomNavbar`), so the delivery tab and the address
search bias come from the same place as the website's.

A component renders the delivery option when `available` is true and never learns
what `catering_only` is or where the radius is stored. That containment is the point
— it is what stops the availability rule from being reimplemented per surface.

`isCatering` is passed in rather than read from cart state, so the same hook serves a
catering page and a regular checkout without a hidden dependency.

---

## 4. Address entry

The two platforms take different routes to the same result, because the POS cannot
run the browser Places widget.

### Web — already built, needs wiring

`packages/website-core/src/components/catering/DeliveryAddressField.tsx`

A Places Autocomplete input that calls `onCoordinatesChange({ lat, lng })` on
selection, and degrades to a plain text field when no API key is present. It loads
Google's script in-browser using `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.

**It currently has zero consumers.** To use it:

```tsx
const { setDeliveryAddress } = useDelivery();
const [address, setAddress] = useState("");
const [coords, setCoords] = useState(null);

<DeliveryAddressField
  value={address}
  onChange={setAddress}
  onCoordinatesChange={setCoords}
  googleMapsApiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}
/>
// on submit:
setDeliveryAddress(address, coords);
```

Web does **not** use the `/places` backend route — it talks to Google directly.

### POS — backend-proxied

`apps/zorgo_pos/app/components/modals/DeliveryAddressModal.tsx`
→ `fetchPlaceSuggestions` / `fetchPlaceDetails` in `packages/zorgo/universal/lib/maps/googlePlaces.ts`
→ `apps/zorgo_backend/services/main_service/src/routes/places.ts`

The client functions never throw: suggestions resolve to `[]` and details to `null`
on any failure, so a Places outage degrades to typing the address out.

React Native cannot load the Maps JS script, so the POS proxies through the backend,
which keeps the API key server-side. Two endpoints:

- `POST /places/autocomplete` → `{ placeId, description }[]`
- `POST /places/details` → `{ address, lat, lng }`

Both require auth (the gateway's catch-all forwards after the auth middleware).

**Session tokens matter.** One UUID per address-entry session is shared by every
autocomplete call and the final details lookup. Google bills that pairing as a single
session; without it, every keystroke bills separately. The modal rotates the token
after each completed selection — if you write another entry point, do the same.

Behaviour: 300ms debounce, 3-character minimum, biased toward the ordering location
using the configured radius. Selecting a suggestion captures coordinates. Typing
freehand and pressing "Use this address" stores the text with **no** coordinates —
allowed on purpose, see §6.

---

## 5. Pricing — server-side, always

**Where:** `calculateDeliveryFee()` in `packages/zorgo/universal/utils/priceUtils.ts`

```ts
calculateDeliveryFee(order, config)  // flat fee if type_id is DELIVERY, else 0
```

The **server recomputes this from the franchise config** in `calculateOrderTotal`
(`main_service/lib/utils.ts`) and stores the result on the order. A `delivery_fee`
sent by a client is ignored.

Do not fold the delivery fee into `service_fee`. `service_fee` is derived and gets
recomputed on every order edit, so anything hidden in it silently vanishes on the
first modification. It is also subtracted from revenue in monthly reporting, and
refunds drain it before tax and subtotal.

The fee flows through the whole money path:

- `orders.delivery_fee` — included in `orders.total`, so the payment intent picks it
  up automatically via `remainingBalance`
- `allocateChargeLegs` — allocates a delivery leg so split payments account for it
- `charges.delivery_fee` — per-charge portion, on both card and cash paths
- `applyRefundToChargeRecord` — drains alongside the service fee, before tax
- `aggergateCharges` — sums it so receipts reconcile

---

## 6. Range validation — two layers

Distance is **straight-line (haversine)**, not driving distance:
`isWithinDeliveryRadius()` in `utils/orderUtils.ts`.

Straight-line distance is always ≤ road distance, so this only ever over-accepts near
the boundary; it never wrongly rejects a valid address. The upgrade path is
`routes/distance-matrix.ts`, which already proxies Google Distance Matrix and accepts
`"lat,lng"` strings.

### Client-side (advisory)

`useDelivery().checkAddress(coords)` → `{ inRange, miles }`. Use it for immediate
feedback at address entry. It is not a guarantee.

### Server-side (enforcing)

`assertDeliverable(order, db)` in `main_service/lib/utils.ts`, called at the top of
`processNewOrder` — before anything is written.

**You do not need to call this yourself.** Any order created through `processNewOrder`
is already covered. Call it directly only if you add a *new* order-creation path that
bypasses `processNewOrder`. It throws on violation; the message is customer-safe.

It deliberately **skips validation when the order has no coordinates.** A real address
Google doesn't recognise still has to be deliverable, and POS staff must be able to
override. The consequence: a client can skip the radius check by omitting
coordinates. Acceptable for staff-facing POS; revisit if it is ever abused.

---

## 7. Display

Delivery orders read correctly everywhere because four duplicated implementations
were consolidated into two utils:

- `getOrderType(typeId)` — "Dine In" / "To Go" / "Delivery". Previously hardcoded in
  three POS files as `type_id === 1 ? "Dine In" : "To Go"`, which rendered delivery
  orders as "To Go".
- `getOrderDueTime(order, deliveryMinutes?)` — honours `time_requested`, else
  `time_placed` + the franchise's `delivery_minutes` (default 45) for delivery, 20
  otherwise. Previously a bare `addMinutes(order.time_placed, 20)` in four places.
  `deliveryMinutes` is passed in rather than read from the store so the util stays
  pure; call sites with store access supply
  `MenuStore(s => s.franchiseDeliveryConfig.delivery_minutes)`.

Use these rather than reading `type_id` or adding minutes inline.

Receipts (`native/components/Receipt.tsx` and `universal/components/Receipt.tsx` —
keep them in sync) show a **"Deliver to"** block and an itemised delivery fee row.
The address is intentionally *ungated* by receipt config: a driver needs it
regardless of how the franchise styled its receipts.

---

## Your next steps

1. **Apply both migrations** via the Supabase site:
   `supabase/migrations/add_delivery_fee.sql`, `add_delivery_coordinates.sql`.
   Additive nullable columns; safe in any order, before or after the code ships.

2. **Set `GOOGLE_PLACES_API_KEY` in `main_service`.** Without it, `/places` returns
   500 and POS autocomplete silently falls back to plain typing. (The pre-existing
   `/distance-matrix` route reads a different variable, `GOOGLE_MAPS_API_KEY`.) The
   key needs Places API (New) enabled, not just the legacy Places API.

3. **Apply `supabase/migrations/20261001120000_locations_delivery_paused.sql`** before
   using the POS delivery pause. Until it runs, the pause switch errors on save;
   force close is unaffected.

4. **Enable delivery for a test franchise.** In the dashboard, go to
   **Catering → Settings → "Catering delivery"** (`zorgo_site/app/(dashboard)/catering/settings`).
   Flip **Offer delivery** — that toggle saves immediately on its own. The other
   fields (delivery fee, max radius, quoted delivery time, per-mile surcharge) are
   disabled until the toggle is on and require pressing **Save**.

   Everything writes to the `delivery` row of `franchise_feature_config` as jsonb, so
   you can also set it directly in SQL:

   ```sql
   insert into franchise_feature_config (franchise_id, feature, config)
   values (123, 'delivery', '{"does_deliver": true, "delivery_fee_cents": 399,
                              "max_delivery_radius_miles": 5, "delivery_minutes": 45}')
   on conflict (franchise_id, feature) do update set config = excluded.config;
   ```

   `catering_only` has no UI control yet — set it in SQL if you need it.

5. **Confirm the test location has `lat`/`lng`.** Range validation no-ops without
   them.

6. **Wire the web side** — pass `onCoordinatesChange` into `setDeliveryAddress` per §4.

7. **Move the delivery settings UI out of catering.** Marked with `ponytail:` comments
   in `DeliveryConfigSection.tsx` and `CateringSettingsStore.ts`. There is also no UI
   control for `catering_only` yet — it can only be set directly in the table.

---

## How to test

### Automated

```bash
npx vitest run   # from repo root, not the package
```

Delivery-specific suites:

- `packages/zorgo/universal/utils/delivery.test.ts` — labels, distance, radius, availability, due times
- `packages/zorgo/universal/utils/deliveryFee.test.ts` — fee gating, totals, history stability
- `packages/zorgo/universal/store/cartDelivery.test.ts` — address/coordinate invariants
- `packages/zorgo/universal/utils/locationOrderingAvailability.test.ts` — force close / pause intake decision
- `packages/zorgo/universal/lib/maps/googlePlaces.test.ts` — POS Places client degrades instead of throwing
- `apps/zorgo_backend/services/main_service/src/routes/create-order.test.ts` — server enforces the switches
- `apps/zorgo_backend/services/main_service/src/routes/locations.test.ts` — who may flip them

Two failures in `packages/zorgo/backend/messaging/services/targeting.test.ts` are
**pre-existing** and unrelated.

### Manual — the paths worth walking

1. **Tab visibility** — with `does_deliver: false`, the Delivery tab should not appear
   in the POS bottom bar. Flip to true and it appears.
2. **Catering-only** — set `catering_only: true`. The tab should appear on catering
   carts and not on regular ones.
3. **Autocomplete** — type 3+ characters into the POS delivery address modal; expect
   suggestions biased near the location. Selecting one should fill the address and
   store coordinates.
4. **Checkout guard** — select Delivery, add items, press continue without an address.
   The modal should open and payment should resume after confirming.
5. **Fee** — confirm `orders.delivery_fee` is set and `orders.total` includes it, and
   that the charged Stripe amount matches.
6. **Receipt** — print or preview; expect the "Deliver to" block and the fee row.
7. **Due time** — a delivery order should quote 45 minutes, a takeout order 20.
8. **Out of range** — set a 1-mile radius, pick an address 20 miles away, and confirm
   order creation is rejected server-side.
9. **Type preservation** — create a delivery order, edit it, save. It must still be
   type 3. (This used to silently become Dine In.)
10. **Pause** — Settings → Store Status → turn Delivery off. The status bar shows
   "Delivery paused", the Delivery tab leaves the bottom bar, and a website delivery
   checkout is refused. Pickup still goes through. A franchise with
   `does_deliver: false` shows no Delivery switch at all.

---

## Known gaps

- **Per-franchise delivery time** is configurable via `delivery_minutes`; the 45
  minute constant is now only the fallback.
- **`cents_per_mile` is not wired.** Now unblocked — orders carry coordinates, and
  `distanceInMiles` exists. Marked `ponytail:` in `priceUtils.ts`.
- **No coordinates ⇒ no range enforcement** (§6).
- **Two `calculateCharges` functions mean different things by `service_fee`** — the
  universal one stores the customer-visible fee, the backend one
  (`main_service/lib/utils.ts`) stores the Stripe application fee. Pre-existing, makes
  revenue reporting unreliable, worth its own ticket.
- **Receipts are duplicated** across native and universal and must be edited in
  tandem.
- **Delivery settings UI still lives under catering.**
