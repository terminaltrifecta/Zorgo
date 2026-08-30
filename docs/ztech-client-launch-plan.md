# ztech client launch plan

Getting `zorgo_site` in front of franchise clients: performance, orders, order detail
+ catering confirmation, users. Moving ztech onto the `@zorgo/next` boot/caching path on
the way through.

## What is already true

| Piece | Where |
|---|---|
| Orders list — paged, searchable, franchise/location scoped, refund action | `packages/zorgo/universal/components/OrderTable/` |
| Order detail, event timeline, **who confirmed / when / via what** (`deriveApproval`) | `packages/zorgo/universal/components/OrderStatus/` |
| Confirm (session) | `POST /orders/:id/confirm` |
| Confirm (emailed token link, no session) | `POST /catering/confirm`, mounted ahead of gateway session auth |
| Detail read, gated on `orders.view` + franchise + location | `GET /orders/:id/detail` (`routes/orders.ts:489`) |
| Page gate + landing redirect | `apps/zorgo_site/middleware.ts`, `utils/access.ts` |
| Nav filtered by the same predicate | `components/sidebar.tsx` |
| **Multi-franchise dashboard token, already minted** | `gateway/routes/auth.ts:306` — `franchise_ids: access.franchiseIds`, `location_ids`, `portal_role`, full `franchises` map |

Client-facing surface per `ROLE_CAPABILITIES`: `franchises`, `locations`, `performance`,
`orders`, plus `users` for owner/manager.

---

## Phase 0 — fix the two live bugs on `/order/:id`

Both found on `/order/7653?token=…` signed in as owner. Both block launch.

### 0a — the confirm button never appears for a session holder

`app/order/[orderId]/page.tsx:75`:

```ts
const can = token ? (capability) => (capabilities ?? []).includes(capability) : sessionCan;
```

The presence of `?token=` discards the session. Two token forms exist:

- `mintOrderToken(redis, orderId, userId)` — manager notification email
  (`agent_service/skills/orderNotifications/trigger.ts:66`) → resolves to that user's live
  access → holds `catering.confirm`.
- `mintOrderToken(redis, orderId)` — customer post-checkout link (`routes/catering.ts:116`)
  → `resolveOrderAccess` returns `{ franchises: {}, franchiseIds: [], locationIds: [] }`,
  i.e. **zero capabilities** by design.

An owner opening the customer form gets `capabilities: []` and no button, even though
`isConfirmable(order)` is true and their session holds the capability.

**Observed repro (order 7653).** Clicked from the **staff** email
(`backend/emails/franchise-catering-request.tsx`), so the token carries `userId` and the
whole chain should authorize:

```
order 7653 → franchise 15, location 21, is_catering, status 13 (REQUESTED) → isConfirmable ✓
list_grants(15) → kcjayd@gmail.com, owner, location_ids null                → catering.confirm ✓
franchiseOfLocation(21) → 15
authorize({ capability, franchiseId: 15, locationId: 21, portal: true })     → should be true
```

Note `access.locationIds` is `[]` for a full-franchise owner — `reducePermissions` only
pushes location ids when the row has them — so `reachesTenant` rests entirely on the
`franchiseIds` check. The `locationId` arm can never carry an owner.

Still returned no button, so the break is environmental. **Open question — check the
`GET /catering/order/7653?token=…` response body:** `capabilities: []` means the token
resolved but `authorize` refused; `capabilities` *absent* means the local `main_service`
predates the field and `(capabilities ?? [])` silently degrades to `[]`; a 401 would mean a
Redis mismatch, ruled out because the order rendered.

### Dev-loop hazard: order links are hardcoded to production ztech

`ZORGO_SITE_URL` is a single global env var pointing at `zorgotech.com`, and
`buildOrderUrl` composes every emailed order link against it — for restaurant sites too.
There is no local/staging override, so testing means hand-rewriting the host to
`localhost:3001`. That carries a **deployed-minted token into a local backend**: the token
lives in Redis, so it only resolves if the local stack shares Redis with whatever minted it,
and the local `main_service` may be an older build than the one that wrote the link. Both
are silent failures that look like a permissions bug.

Per-franchise `ZORGO_SITE_URL` is already flagged as pending in
`backend/orders/access.ts` (`mintOrderToken`'s doc comment). A local override belongs in the
same change. **Own ticket.**

**This is also the argument for the union fix.** The session on `localhost:3001` holds
`catering.confirm` outright; the page instead routes that decision through a token
round-trip that has to cross environments to answer it. The userId-less customer link
resolving to zero capabilities is correct and stays — the fix is strictly additive on the
session side, and makes every failure mode above moot.

**Fix — union, not branch:**
```ts
const can = (c: Capability) => sessionCan(c) || (capabilities ?? []).includes(c);
```

**Mirror bug in `handleConfirm`:** it routes by URL shape
(`token ? /catering/confirm : /orders/:id/confirm`). With the union above the button
appears and then `/catering/confirm` 403s against the token's empty access. Route by
*which authority grants it*: prefer the session route when `sessionCan("catering.confirm")`,
fall back to the token route. Owned by `useOrder` (Phase 1).

**Same place:** an expired token plus a live session currently errors the whole page
instead of falling back to the session read.

### 0b — a signed-in user on `/order/:id` is stranded

`pageCapability("/order/7653")` looks up `ztech.page.order`, which does not exist (the
capability is `ztech.page.orders`). It returns `null`, so `RootShell` treats the route as
marketing and renders the **public navbar and footer** instead of the sidebar. No way back
to `/orders`, no franchise switcher.

Correct for the token audience — a customer must not get dashboard chrome — and wrong for a
session. Make the chrome decision session-conditional rather than route-conditional.

### 0c — walk the path

As a **manager**, after 0a/0b: `/orders` → search → paginate → row click → `/order/:id` →
confirm → reload shows the actor and time. Then `/order/:id?token=…` in a logged-out window
(the customer path) — renders, nothing actionable.

---

## Phase 1 — `useOrder`, and delete `OrderPreviewModal`

Three copies of the same fetch/confirm/reload logic exist today:
`app/order/[orderId]/page.tsx`, `OrderTable/OrderPreviewModal.tsx` (which additionally has a
`loadDetail()` duplicating its own inline `useEffect`), and the confirm path inside each.

Add to `packages/zorgo/universal/hooks/hooks.ts`:

```ts
useOrder(orderId: string | number, options?: { token?: string | null })
  → { order, error, confirm, confirming, confirmError, reload }
```

Owns, in one place:
- read: session → `apiFetch('/orders/:id/detail')`; token → `${API_BASE_URL}/catering/order/:id?token=`
  (also yields `capabilities`); token 401 with a live session → fall back to the session read
- capabilities: **union** of session and token (0a)
- confirm: routed by granting authority, not by URL shape (0a)

**Delete `OrderTable/OrderPreviewModal.tsx`.** `onRowClick` routes to `/order/:id` instead.
One surface, one copy of the logic, one place the 0a bug can ever exist.

**Test:** new `packages/zorgo/universal/hooks/hooks.test.ts` — both read branches, the
401-fallback, capability union (session-only, token-only, both), and confirm routing.
Permission + money path.

**Skipped: `useOrders`.** `OrderTable` is its only caller and already owns its fetcher via
`usePagedData`. Add when a second surface needs the list.

---

## Phase 2 — ztech boots through `@zorgo/next`

The goal is not convenience — it is one boot path, one caching story, and one set of store
initializations shared with the restaurant sites, instead of ztech's hand-rolled
`StoreMounter` effects.

### 2a — teach the token path about multiple franchises

`LocationStore.initialize` already takes a token. It then does:

```ts
const franchiseId = payload.franchise_ids?.[0];   // LocationStore.ts:128
```

The claim has always been plural; the store reads one. Changes:

1. `getLocationDataByFranchiseId(franchiseId)` → accept `number | number[]`
   (`locationUtils.ts:139`). Extend, do not fork.
2. LocationStore token branch → use all of `payload.franchise_ids`; keep the persisted
   `selectedLocation` resolution.
3. **Portal admins hold zero `franchiseIds`** and would get an empty dashboard.
   `getLocationDataByUserId` has a `portal_role === "admin"` → all-franchises branch; the
   token path needs the same, reading `portal_role` off the JWT (already claimed at
   `auth.ts:307`).
4. **`getLocationDataByFranchiseId` filters `permanently_closed` locations out.** Right for
   a restaurant site, silently wrong for ztech — an owner still needs a closed location's
   order history. Make it an option, defaulting to today's behavior for sites.

**Test:** extend the LocationStore tests — multi-id token, admin-with-no-franchises,
closed-location visibility both ways.

### 2b — `ensureZorgoStarted` takes options

`packages/next/src/internal/boot.ts` currently hardcodes: `/api/zorgo-token`,
`enableCartPersistence()`, `method_id: 2 / type_id: 2`, and commerce cascades (stripe per
location, promos, `MenuStore.start({ platform: Platforms.Website })`). None of the commerce
half applies to ztech.

```ts
ensureZorgoStarted({
  token?: () => Promise<string | undefined>,  // default: fetch("/api/zorgo-token")
  commerce?: boolean,                          // default true — cart persistence, method/type,
                                               //   menu, promos, stripe cascades
  mount?: () => void | Promise<void>,          // app-private stores + cascades, run after core boot
})
```

Every existing site keeps today's behavior by passing nothing. Core boot (token provider
registration before the first await, store rehydrate, `LocationStore.initialize`) stays
shared; the commerce cascades move behind `commerce`.

`mount` is the extension point for stores that must not be in the package's public surface —
ztech's `AgentAlertStore`/`AgentSkillConfigStore`, and `OrderStore` if it ever mounts here.

### 2c — ztech registers its boot

**No new site secret and no `/api/zorgo-token` route.** ztech's token provider is
`AuthStore.getState().getToken()`, which already mints the multi-franchise dashboard token
and re-mints at exp−60s.

New `apps/zorgo_site/app/boot.ts`:
- `setZorgoBoot(() => ensureZorgoStarted({ token: AuthStore.getState().getToken, commerce: false, mount }))`
- `AuthStore.getState().initializeAuthListener()`
- ztech's `mount`: the `StoreMounter` effects rewritten as
  `LocationStore.subscribe(selector, fn, { fireImmediately: true })` cascades

Delete `apps/zorgo_site/components/StoreMounter.tsx`.

**Trim what boots.** Today every signed-in user boots `InventoryStore.loadComponents()`,
`ReceiptStore`, `PromotionStore`, `AgentSkillConfigStore` and `AgentAlertStore` (+ a realtime
subscription) — including a staff member whose only page is `/orders`. All five feed
admin-only pages. Move each into the page that needs it.

### Out of scope here: multi-franchise *site* secrets

`site_secrets.franchise_id` is `integer NOT NULL` (verified), and `auth.ts:136` signs
`franchise_ids: [data.franchise_id]` — a one-element array in a plural claim. A site secret
spanning franchises needs `franchise_ids int[]` or a join table before the mint can say more
than one. Independent of this plan, which rides the dashboard token. **Own ticket.**

---

## Phase 3 — hooks instead of raw stores, on the four client surfaces

125 `LocationStore` refs and 58 `AuthStore` refs across ~90 files. Convert only:

| File | Change |
|---|---|
| `app/(dashboard)/orders/page.tsx` | `LocationStore` → `useLocation()` |
| `app/(dashboard)/users/page.tsx` | `LocationStore((s) => s.locations)` → `useLocation()` (already uses `useAccess`) |
| `app/(dashboard)/performance/page.tsx` | `useGetSelectedLocation` → `useLocation()`; leave `useMetric` |
| `components/sidebar.tsx` | `AuthStore` + `LocationStore` → `useAccess()` + `useLocation()` |

**Blocker to clear first:** `useLocation()` returns
`{ availableLocations, currentLocation, setLocation, getIsCurrentLocationOpen, needsLocationSelection }`
— no `franchises`, no `franchiseId`, no franchise switching, because it was written for
single-franchise sites. **Extend it** to carry the franchise axis: `franchises`,
`franchiseId`, `setFranchise`, `exitToFranchise`, `exitToAccount`. Restaurant sites simply
never read the new fields.

`useAccess()` already supplies `franchiseId`, `locationId`, `can`, `canGrant`.

The other ~90 files are admin-only. Leave them until you are in the area anyway.

---

## Phase 4 — one palette

`globals.css` carries **two competing palettes**: the hex tokens in `tailwind.config.ts`
(`primaryBg`, `lighterBg`, `darkerBg`, `faintWhite`) that the dashboard actually uses, and a
full shadcn light `:root` + `.dark` oklch set nothing coherent consumes. `ModalMounter`
branches on a `LIGHT_MODAL_TYPES` set that is empty.

Collapse to one token set in `globals.css`. Drop the dead oklch block, the empty
`LIGHT_MODAL_TYPES` branch, and the marketing-era classes (`.bigbold`, `.pattern`, `._hero`,
`.claws`, `.char`) once Phase 6 removes their pages.

**Tailwind v4 is out of scope for launch.** The site is on v3 (`@tailwind base`,
`postcss.config.js` → `tailwindcss: {}`, `tailwindcss@^3.3.0`) while carrying an unused
`@tailwindcss/postcss@4` dep — remove the dep or do the migration, don't leave it
half-declared. The migration re-renders every page at once and blocks nothing. Its own pass.

---

## Phase 5 — re-gate admin pages behind a portal capability

Admin pages are Zorgo-only *by role default* (`ROLE_CAPABILITIES.owner` is capped at
`FRANCHISE_PAGES ∪ USER_MANAGEMENT_PAGES`), but `overridesSchema` accepts any string in
`CAPABILITIES`, so `ztech.page.menu` is still *grantable* to a franchise user. The namespace
move makes it structurally impossible.

**Rename in `capabilities.ts`** — `ztech.page.X` → `portal.page.ztech.X`, matching the
existing `portal.page.analytics.X` convention:

`configure-location`, `franchise-details`, `integrations`, `menu`, `components`, `catering`,
`promotions`, `skills`, `receipts`, `ingredient-inventory`, `batch-prep`, `devices`, `tables`
— 13 of 18. Staying `ztech.page.*`: `franchises`, `locations`, `performance`, `orders`, `users`.

**Fix the derivation in `utils/access.ts` first.** `pageCapability()` builds
`"ztech.page." + pathname.split("/")[1]`. After the rename that returns `null` for the moved
routes, leaving them **completely ungated** — middleware bails early on `!capability` and
`RootShell` drops the dashboard chrome. Try both prefixes:

```ts
const PAGE_PREFIXES = ["ztech.page.", "portal.page.ztech."] as const;

export function pageCapability(pathname: string): PageCapability | null {
  const segment = pathname.split("/")[1];
  if (!segment) return null;
  return (CAPABILITIES as readonly string[]).find((c) =>
    PAGE_PREFIXES.some((p) => c === p + segment),
  ) as PageCapability ?? null;
}
```

`PAGE_ROUTES` derives the same way. Keep the four franchise pages first in `CAPABILITIES` —
`firstAllowedPage` returns the first match and that is the landing redirect.

**Verified as no-change:**
- `admin` is `"*"` → keeps every page. `rep` has an explicit list that never held these.
- `owner`/`manager`/`staff` never held them; `isPageCapability` still matches
  `portal.page.ztech.*`, so owner's `CAPABILITIES.filter(c => !isPageCapability(c))` is
  unaffected.
- `users/components/accessFields.tsx` derives its editable set from `ROLE_CAPABILITIES.owner`
  and groups by `capability.split(".")[0]`, so the moved capabilities drop out of
  ManageUserModal on their own.
- **No data migration.** `count(*) filter (where overrides is not null) from permissions`
  → **0 of 36 rows**.

**Tests:** extend `capabilities.test.ts` (no franchise role reaches a `portal.page.ztech.*`
page; admin still does) and `apps/zorgo_site/utils/access.test.ts` (`pageCapability` resolves
both prefixes; `firstAllowedPage` still lands on `/franchises`).

---

## Phase 6 — deletion

**Free — 20 of 37 `components/ui/*` are imported by zero files:** `alert, avatar, badge,
calendar, chart, command, dropdown-menu, employee-card, label, metric-card, progress,
radio-group, scroll-area, skeleton, switch, table, tabs, textarea, toaster, tooltip` — plus
their `@radix-ui/*` entries in `package.json`.

**Route candidates**, unreferenced by navbar or footer (which link only `/`, `/contact`,
`/privacy-policy`, `/tc`): `app/ui-preview/*`, `app/kds`, `app/kiosk`, `app/pos`, `app/works`,
`app/about`, `app/pricing`. Verify against `app/page.tsx` and `Hero.tsx` before cutting.

**`MenuManagementStore` (1136 lines) — leave it.** Consumed only by `menu/` and `catering/`,
both admin-only after Phase 5, neither on the client path. Rewriting it ships nothing to
clients. Quarantined by the capability move.

---

## Not in scope

- Tailwind v4 migration (Phase 4)
- Multi-franchise **site** secrets — `site_secrets` schema change (Phase 2)
- `useOrders` hook (Phase 1)
- `MenuManagementStore` rewrite (Phase 6)
- **Modal store fan-out.** The eventual goal is complex state fanned out to client sites
  through `ModalStore`. Nothing to do now: ztech's `ModalMounter` already has the stack with
  everything below the top kept mounted, `useUnsavedGuard` dirty interception, and
  sheet/dialog display styles — the scaffold's `ModalHost` is the simplified one. When the
  fan-out lands, it promotes ztech's behavior into the package, not the reverse.
