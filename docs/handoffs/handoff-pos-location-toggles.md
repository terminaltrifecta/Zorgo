# Handoff: POS location toggles, backend PATCH, modal feel

Written 2026-09-19. Scope: give restaurant owners a settings surface on the POS to
toggle `force_close` and per-location delivery, route those writes through
`zorgo_backend` instead of Supabase, and fix the "heavy click" feel of POS modals.
Read this before touching `apps/zorgo_pos/app/(tabs)/settings/`, `LocationStore`,
or `ModalMounter`.

Direction from Casey: the POS is being dumbed down to a **consumer of backend
endpoints**. Prefer `apiFetch` over direct Supabase in anything you touch. Do not
add new stores, new modal systems, or new settings navigation — everything below
reuses what exists.

---

## 0. Ground truth (verified against code, not docs)

| Thing | Where | Notes |
|---|---|---|
| Settings shell | `apps/zorgo_pos/app/(tabs)/settings/index.tsx` | Sidebar + page, no navigation. `SETTINGS_PAGES` array. |
| Location page | `settings/_components/LocationSettingsPage.tsx` | Location picker via `ListSelect`. Toggles go here. |
| Toggle row markup | `settings/_components/PreferencesSettingsPage.tsx:30-38` | Bordered row + RN `Switch`. Copy this; do not make a component. |
| `force_close` write | `LocationStore.setForceClose` → `locationUtils.setForceClose` | **Direct Supabase.** Also updates `selectedLocation`. |
| Generic location write | `LocationStore.updateLocation` → `locationUtils.updateLocation` | Direct Supabase. Sends the **whole row** `{...location, ...updates}`. Does **not** update `selectedLocation` (drift vs `setForceClose`). Callers: `zorgo_site` `configure-location/page.tsx:158`, `LocationModal.tsx:152`. |
| Franchise delivery support | `franchise_feature_config` row `delivery` → `MenuStore.franchiseDeliveryConfig` | Gate with `isDeliveryAvailable()` from `@zorgo/universal/franchiseFeatureConfigs`. `BottomNavbar.tsx:215` already does this. |
| Per-location delivery flag | **does not exist** | `Location` (`interfaces.ts:39`) has `force_close` only. Needs a column. |
| Backend location reads | `main_service/lib/locations.ts` | `fetchPublicLocations` cached in Redis 24h under `franchise:locations:public:${franchiseId}`. No write route exists. |
| Backend auth helper | `lib/locations.ts` `authorizeLocation(auth, locationId)` | Use this; handles franchise-scoped tokens. |
| Route template | `main_service/src/routes/_template.ts` | zod + `zValidator`, `{ data }` / `{ error }`. Mount in `src/server.ts`. |
| POS → backend client | `@zorgo/universal/utils/api` `apiFetch` | Token provider registered in `app/_layout.tsx:7`. Existing users: `usePosOrderActions`, `usePaymentFlow`, `CashManagementPage`. |
| Modal system | `app/components/ModalMounter.tsx` + `@zorgo/universal/store/ModalStore` | Zustand stack, absolute-positioned `View`, reanimated 100ms open. |
| Order card press | `app/components/OrderSummary.tsx:220` | Bare `<Pressable>` on the header, no pressed style. |
| Sites' `force_close` | prebuild → `lib/generated` via `/franchise-info/locations/:id` (`packages/next/src/server.ts:489`), then `LocationStore.hydrate`/`initialize` live | The Redis cache only affects the **next site build**, not runtime. |

---

## 1. Backend: `PATCH /locations/:locationId`

**Migration** `supabase/migrations/<ts>_locations_delivery_paused.sql` (applied manually via Supabase UI, per CLAUDE.md):

```sql
alter table public.locations
  add column delivery_paused boolean not null default false;
```

**Types** — `packages/zorgo/universal/interfaces.ts` `Location`: add `delivery_paused?: boolean;` next to `force_close`. Add `"delivery_paused"` to `PUBLIC_LOCATION_COLUMNS` in `lib/locations.ts` so sites can honor it later.

**Route** — new `main_service/src/routes/locations.ts`, copied from `_template.ts`:

- `PATCH /:locationId`
- Body schema: `z.object({ force_close: z.boolean().optional(), delivery_paused: z.boolean().optional() }).strict()` — strict on purpose; a device token must not be able to edit name/hours/stripe ids.
- Auth: `authorizeLocation(c.get("auth"), locationId)` → 403.
- Write: `supabase.from("locations").update(body).eq("location_id", id).select(PUBLIC_LOCATION_COLUMNS).single()`.
- Invalidate: `await redis.del(\`franchise:locations:public:${row.franchise_id}\`)` (import `redis` from `lib/clients`). Wrap in try/catch like `cached()` does — Redis being down must not fail the write.
- Return `{ data: row }`.
- Mount: `app.route("/locations", locationsRoute)` in `src/server.ts` next to `/franchise-info`.

**Test** — `src/routes/locations.test.ts` (colocated, vitest, fake Supabase chain like `invites.test.ts`):
1. Token without access to the location → 403, no Supabase call.
2. Body with an extra key (`name`) → 400 (strict schema).
3. `{ force_close: true }` → update payload is exactly `{ force_close: true }`, `redis.del` called with the franchise key.
4. Redis throws → still 200.

Run from `apps/zorgo_backend/services/main_service` with `pnpm test`.

Skipped: PATCH for name/address/hours (the zorgo_site fields). Add those fields to the schema when zorgo_site moves off Supabase for location writes; until then the site keeps its Supabase path.

---

## 2. Store: one write path

`packages/zorgo/universal/store/LocationStore.ts` + `utils/locationUtils.ts`:

- **Delete** `setForceClose` (store action and util). Grep callers first: `zorgo_site` may use it — if so, redirect them to `updateLocation`.
- **`updateLocation`** becomes the single write path and must update **both** `locations` and `selectedLocation` (today only `setForceClose` does the latter — that's the drift).
- Add a `via` decision without forking the function: if `updates` only contains keys in `{force_close, delivery_paused}`, call `apiFetch(\`/locations/${id}\`, { method: "PATCH", body })`; otherwise keep the Supabase path for zorgo_site's full-row edits. Mark it `// ponytail: dual path until zorgo_site location edits move to the backend`.
- Fix `locationUtils.updateLocation` to send **only `updates`**, not `{...location, ...updates}`. Writing the whole row back on every edit is a foot-gun independent of this work.

**Test** — extend or add `LocationStore.test.ts`: a `force_close`-only update hits `apiFetch` (capture with `registerTokenProvider` + a `fetch` stub like `OrderStore.test.ts`) and updates `selectedLocation`; a name update hits the Supabase fake and sends only the changed key.

---

## 3. POS: settings surface

`apps/zorgo_pos/app/(tabs)/settings/_components/LocationSettingsPage.tsx`:

- Below the `ListSelect`, when `selectedLocation` exists, render a bordered block (copy the row markup from `PreferencesSettingsPage.tsx:30-38`) with:
  - **Temporarily closed** — `Switch value={selectedLocation.force_close ?? false}` → `updateLocation({ force_close: v }, selectedLocation)`.
  - **Pause delivery** — only rendered when `isDeliveryAvailable(MenuStore((s) => s.franchiseDeliveryConfig))`. `value={selectedLocation.delivery_paused ?? false}` → `updateLocation({ delivery_paused: v }, selectedLocation)`.
- One-line helper text under each: "Ordering sites show Closed" / "Delivery hidden at checkout".
- No optimistic state, no local `useState` mirrors — the store already updates `selectedLocation` after the PATCH resolves; a 200ms delay on a `Switch` is fine. If it isn't, add optimistic set in `updateLocation`, not in the page.

`settings/index.tsx` cleanups (small, do while in there):
- Replace the hardcoded `["preferences","location","printer"].includes(...)` + `printer && !hasSelectedLocation` gates with a `visible?: (ctx: { ready: boolean; hasLocation: boolean }) => boolean` field on each `SETTINGS_PAGES` entry.
- Drop the `initialPage` computation — `useState("preferences")` + the existing `useEffect` on `page` does the same job once.

Skipped: role-gating the toggles to "owner". The POS has no per-employee permissions model today; device token = location authority. Add a gate when employee roles exist on the POS.

---

## 4. Franchise config: where it lives in the POS

**Do not create a `FranchiseStore`.** Feature config already lives on
`MenuStore.franchiseDeliveryConfig` / `franchiseCateringConfig` with 11 readers
across `website-core`, `native/Receipt`, `hooks.ts`, `CartStore`, and the POS.
Moving the field is cross-package churn for no behavior change.

**Phase A (this work):** POS reads `MenuStore.franchise*Config`. Per-location state
(`force_close`, `delivery_paused`) lives on `LocationStore.selectedLocation`.
Franchise row stays on `LocationStore.franchises`.

**Phase B (separate PR — "consumer of backend"):** change the *source*, not the home.
1. `main_service/lib/featureConfig.ts` — add `delivery` and `receipts` to
   `PublicFeatureConfig` (neither carries staff emails; the allowlist stays honest).
2. `MenuStore.start({ featureConfig? })` — when supplied, skip the anon Supabase
   `getFranchiseFeatureConfig` reads. `usePosFranchiseStores` fetches
   `GET /franchise-info/feature-config/:id` via `apiFetch` and passes it in. Sites
   pass their `lib/generated/featureConfig`.
3. Delete the Supabase feature-config reads from `MenuStore.start` once every
   caller supplies it.

---

## 5. Modal "heavy click"

Diagnosis (code-read, not profiled — measure before Rung 3):

1. `OrderSummary.tsx:220` `Pressable` has no pressed style → zero feedback until the
   modal has fully mounted.
2. `OrderInfoContent` (`OrderInfoModal.tsx`, 600 lines) mounts synchronously in the
   tap handler; it and `RefundContent`/`TimeEditContent` call `useModalStore()`
   with **no selector** (`:169`, `:348`, `:509`), re-rendering on every
   `setWorkingData`.
3. `ModalMounter.tsx` `AnimatedDialogCard` sets `opacity.value = 25` → clamps to 1,
   so there is no fade-in; the 0.97→1 scale alone reads as a stutter.

Ladder:

- **Rung 1 (do now):** `style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}`
  + `android_ripple={{ color: "rgba(255,255,255,0.1)" }}` on the header `Pressable`.
  Fix `opacity.value = 25` → `0`. Selector-ize the three `useModalStore()` calls
  (`useModalStore((s) => s.openModal)` etc.).
- **Rung 2 (measure):** `performance.now()` in `openOrderInfoModal`; log the delta in
  `AnimatedDialogCard`'s `useLayoutEffect`. Under ~60ms on the target device → stop.
- **Rung 3 (only if >100ms):** render the backdrop + empty card on the tap and mount
  `Component` from a `useEffect` one frame later, so the shell paints before the
  heavy content. Keep it inside `ModalMounter`; no new abstraction.

Not the cause: horizontal `FlatList` (no press delay), underlay rendering (stacked
modals only), reanimated (UI thread).

---

## 6. Order of work / checkpoints

Batched by blast radius, not by section:

1. **Backend + migration + types** (§1). Test passing. Checkpoint.
2. **Store collapse** (§2). Grep `setForceClose` and `updateLocation` callers in
   `zorgo_site` and confirm they still compile. Test passing. Checkpoint — this
   touches a shared package.
3. **POS settings page + index cleanup + modal Rung 1** (§3, §5). Ask Casey for a
   screenshot — his dev server is already running (see memory:
   `dev-server-already-running`); do not launch one.
4. **Phase B** (§4) is a separate PR after 1–3 land.

## 7. Open questions for Casey

- Should the Redis invalidation also trigger a site rebuild hook, or is "next build
  picks it up" acceptable? (Runtime `force_close` on sites comes from
  `LocationStore.initialize`, so the pill updates live regardless.)
- Do the sites' checkout/delivery gates need to read `delivery_paused` in the same
  PR, or can that follow? Readers: `hooks.ts:1025`, `CartStore.ts:304/339`,
  `website-core/useCateringConfig.ts`.

## 8. Rules that apply

- Run tests from repo root `pnpm test` (universal) and from
  `apps/zorgo_backend/services/main_service` (`pnpm test`) — paste the summary.
- No new deps. No new files beyond `routes/locations.ts`, its test, and the
  migration.
- Tailwind default scale only; the existing `w-[500px]` in Preferences is a smell —
  match it for consistency this pass, flag it, don't spread it.
- Propose non-trivial diffs and wait for go-ahead; CLAUDE.md collaboration rules.
