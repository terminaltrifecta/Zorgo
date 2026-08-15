# Handoff — optional delivery address field in `@zorgo/next`

Branch: `zorgo-next-v2`. Everything below is our half of delivery: the customer-facing
address input in the SDK checkout. Wiring the address into the cart/order is **not**
ours — see "The other branch".

---

## The other branch (context only — do not implement against it here)

`delivery-db-changes`, commit `24aefc54 "basic seams for delivery stuff"`, is a
colleague's work. It does **not** touch Google Places at all. It builds the data side:

| What | Where |
|---|---|
| `useDelivery({ isCatering })` → `{ available, feeCents, centsPerMile, maxRadiusMiles, checkAddress, setDeliveryAddress }` | `packages/zorgo/universal/hooks/hooks.ts` |
| `CartStore.setDeliveryAddress(address: string \| undefined)` — trims, blank clears, and switching order type off DELIVERY drops it | `packages/zorgo/universal/store/CartStore.ts` |
| `distanceInMiles(from, to)` / `isWithinDeliveryRadius(from, to, maxMiles)` over `Coordinates { lat, lng }` | `packages/zorgo/universal/utils/orderUtils.ts` |
| `isDeliveryAvailable(config, { isCatering })` | `packages/zorgo/universal/franchiseFeatureConfigs.ts` |

**The shape he expects from us is two values:**

1. a plain address **string** → eventually `setDeliveryAddress(value)`
2. **`{ lat, lng }`** → eventually `checkAddress(coords)` → `{ inRange, miles }`

That is the entire contract. Our field must be able to emit both. It must **not**
import `useDelivery`, `setDeliveryAddress`, or `checkAddress` — none of them exist on
`zorgo-next-v2`, and the merge is his to do. Leave the two callbacks as props so the
merge is a one-line change per call site.

---

## Current state on our branch

`packages/zorgo/universal/components/Form/`:

- `hooks/useGooglePlaces.tsx` — the hook
- `components/GoogleMapsScript.tsx` — injects the script, reads
  `process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, dispatches a `google-maps-loaded` window event
- `fields/Location.tsx` — `LocationField`, wraps `TextField` + the hook
- `lib/maps/googlePlaces.ts` — `loadGoogleMapsScript(apiKey)`, idempotent

Only consumer today: zestia's food-truck flow, via
`@zorgo-website-core/src/components/Form` → the same shared files. **zestia is the
regression check** for every change below; its "Event location" field must keep
behaving exactly as it does now.

`@zorgo/next` already re-exports all of this (`packages/next/src/index.ts:14`,
`export * from "@zorgo/universal/components/Form"`), so `LocationField` ships today —
it is just not usable for delivery and not stable.

### Defects to fix (all of these, not a subset)

1. **New `Autocomplete` on every render.** `useGooglePlaces.tsx:60` lists
   `setEventLocation` / `onCoordsResolved` in the effect deps, and `Location.tsx:35`
   passes an inline arrow. Widgets and listeners stack on the same input. Fix with
   refs holding the latest callbacks; the effect should depend only on the input ref
   and the option values, and run once.
2. **No teardown.** Never calls `google.maps.event.clearInstanceListeners`. Add it in
   the effect cleanup.
3. **`isApplyingAutocompleteRef` is write-only.** Required prop the hook sets and
   never reads. Delete it from the hook signature and from `Location.tsx`.
4. **No structured address.** `fields: ["formatted_address","name","geometry"]` only.
   Add `address_components` and `place_id`, and surface them so a caller can persist
   street/city/state/zip and a stable id later.
5. **Coordinates never reach the field.** The hook accepts `onCoordsResolved`;
   `LocationField` doesn't pass one. This is the single gap between our branch and his.
6. **Suggestions render under modals.** Google mounts `.pac-container` on `body` with a
   low z-index. Inject one `<style>` rule once, guarded by element id. (There is a
   working version of this in `packages/website-core/src/components/catering/DeliveryAddressField.tsx:9`
   — copy the idea, don't take a dependency on that file. It is a third copy of this
   widget and is not the standard; `@zorgo/next` is.)
7. **Fragile load handshake.** The hook waits on a custom `google-maps-loaded` event
   that only `GoogleMapsScript` dispatches, `{ once: true }`. Drop the event dance:
   have the hook `await loadGoogleMapsScript(key)` directly and stop rendering
   `GoogleMapsScript` from `LocationField`. Fewer moving parts, no ordering race.
8. **Silent when misconfigured.** No key, or the script fails to load → field must stay
   a usable plain text input (it already renders one) and the hook should report a
   `ready: boolean` so a caller can drop the "pick a suggestion" helper text. One
   `console.warn` in development when the key is missing; never throw.
9. **Free text submits as an address.** With autocomplete live, typing without picking
   a suggestion yields a string and no coords. Expose that state (`ready && !coords`)
   so a caller can validate; do not hard-block submission from inside the field.

Keep the legacy `google.maps.places.Autocomplete` widget. `PlaceAutocompleteElement`
is the successor but is a separate migration, not this task.

---

## What to build

### 1. `useGooglePlaces` — rewrite in place

Signature (options object, all optional except the ref):

```ts
useGooglePlacesAutocomplete({
  inputRef,
  types,            // default ["establishment", "geocode"] — preserves zestia
  onPlaceSelected,  // ({ address, coords, components, placeId }) => void
})  // → { ready: boolean }
```

`address` keeps the existing "name, formatted_address" composition logic from
`useGooglePlaces.tsx:29-36`; zestia depends on it.

### 2. `LocationField` — extend, don't fork

Add to `LocationFieldSchema` (`fields/Location.tsx:11`): `types` and any new display
options, with defaults that reproduce today's behavior. Add a non-schema
`onPlaceSelected` callback prop (functions don't belong in the zod schema — same way
`TextFieldInput` carries `inputRef` outside the parsed type, `types.tsx:58-61`).
Everything else stays as is. No new field component.

### 3. `DeliveryAddressField` in the SDK checkout

New file `packages/next/src/components/client/CheckoutForm/DeliveryAddressField.tsx`,
exported from that folder's `index.ts` like every other piece, so a site can compose it
standalone.

Follow the established options pattern rather than inventing props:

- **Zod schema with defaults** for the field's own options, parsed inside the
  component — exactly how `TextField` does `TextFieldSchema.parse(raw)`
  (`fields/TextField.tsx:58`) and how `FieldSchema` (`Form/types.tsx:6-23`) supplies
  every default. Callers pass a `Partial<>`; they never thread a full prop set.
  Sensible defaults: `fieldId: "deliveryAddress"`, `label: "Delivery address"`,
  `placeholder: "Start typing your address"`, `types: ["address"]`, `required: false`.
- **Styling comes from the existing slots**, not new class props: take
  `slots?: CheckoutFormSlots` defaulted to `CHECKOUT_FORM_SLOTS` and spread
  `fieldClassName` / `containerClassName` / `fieldLabelClassName` / `fieldErrorClassName`
  the way `ContactFields.tsx:24-29` does. Do **not** add slot keys to `classes.ts`
  unless a genuinely new visual element needs one.

### 4. The `CheckoutForm` prop — off by default

`CheckoutForm` (`packages/next/src/components/client/CheckoutForm/CheckoutForm.tsx:30`)
gains one optional prop, threaded to `DetailsStep` → `DeliveryAddressField`:

```tsx
delivery?: boolean | Partial<DeliveryFieldOptions>
```

- omitted → off, current behavior byte-for-byte
- `delivery` / `delivery={true}` → on with schema defaults
- `delivery={{ label: "Where are we dropping this off?" }}` → on, one override, the rest
  from the schema

Resolve it once in `CheckoutForm` (`true` → `{}`, `undefined` → don't render) and pass
the parsed options down. `DetailsStep` renders the field inside the existing
`DynamicFormShell`, under the contact fields, before `ConsentFields`.

`handleSubmit` in `DetailsStep.tsx:27` may read `values.deliveryAddress`, but **must not
call any cart mutator for it** — that's the merge. Leave it collected and unused; a
one-line `// wired up when delivery-db-changes lands` comment is enough.

### 5. Scaffold env plumbing

Without a key the field silently degrades to a plain input, so add
`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` to:

- `packages/next/src/internal/scaffold/templates/tree/.env.gen.ts` (alongside the Stripe key)
- the `cli.ts` prompt (`packages/next/src/cli.ts:98` is the Stripe prompt — mirror it),
  optional, blank allowed

Note in the scaffold README that the browser key must be HTTP-referrer restricted to the
site's domain. One key with a maintained referrer list, or a key per site — flag to Casey
which one before a real site ships; don't decide it in code.

---

## Out of scope

- Anything touching `CartStore`, `useDelivery`, radius rejection UI, fee/mileage display,
  order totals — all `delivery-db-changes`.
- Migrating to `PlaceAutocompleteElement`.
- Deleting `website-core/src/components/catering/DeliveryAddressField.tsx` and the
  `zorgo_dev_portal` copy. Both become redundant once `LocationField` emits coords;
  consolidate in a later pass, and don't model this work on either of them.

---

## Verification

- `pnpm test` — `vitest run` from the repo root (existing suite must stay green).
- Manual, zestia food-truck form (unchanged behavior): typing suggests, selecting fills
  the input, no duplicate `.pac-container` nodes in the DOM after several keystrokes,
  and only **one** `Autocomplete` constructed per mount. React DevTools re-render of the
  parent must not construct another.
- Manual, a scaffolded site's `/checkout`: default render has no address field; with
  `delivery` enabled the field appears, suggestions sit above any modal, and selecting a
  suggestion produces both a formatted string and `{ lat, lng }` (log them — nothing
  consumes them yet).
- With `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` unset: field renders, is typeable, submit works,
  one dev warning, no thrown error.

Casey's dev server is already running (port 3001, gateway + backend) — do not start
another; ask for a screenshot instead.
