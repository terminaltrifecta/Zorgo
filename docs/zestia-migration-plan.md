# Zestia → `@zorgo/next` migration plan

Working doc spanning `Zorgo` and its sibling `ZorgoRestaurants`. Two tracks so Zestia
isn't blocked on the port. **Delete this file when the last box is ticked.**

> Verified against code and the franchise-15 DB on 2026-08-21; re-verified against git
> history and Linear on 2026-08-26 (see **Progress log** at the bottom).
> Design source: *gozestia.com — web brand and design change checklist*, Modish Creative Co.,
> Aug 2026 (`~/Downloads/zestiafeedback.pdf`). Its IDs (HD/SP/TY/FT/NV/MN/CT/MB) are used below.

---

## Source of truth: Linear, not this doc

Every item below is one or more issues in the Linear project **"Zestia → @zorgo/next
migration"** (project id `b5132ccb-cdb1-4b37-86be-a981d7d44847`, issues `ZOR-389`
through `ZOR-419`). This file is a static snapshot — issue status, descriptions, and
comments move in Linear and are **not** kept in sync here beyond the ID references
inline. Before starting work on any item:

```
mcp__linear-server__list_issues  project: "b5132ccb-cdb1-4b37-86be-a981d7d44847"  orderBy: "createdAt"
mcp__linear-server__get_issue    id/identifier: "ZOR-###"   # full description + comments
```

`list_issues` truncates descriptions; use `get_issue` for the full checklist on any
one issue before starting it. Status as of 2026-08-21 (last full recount): **12 Done**
(ZOR-389–393, 395, 396, 400–404), **19 Backlog** (ZOR-394, 397–399, 405–414, 415–419) —
this has drifted since: ZOR-398 and ZOR-420 shipped 2026-08-26, ZOR-406 and ZOR-422 (filed
2026-08-27, outside the original ZOR-389–419 range) are Done as of 2026-08-27. Re-check with
`list_issues` before trusting any status in this doc, including this line.

> **Migrations authored ≠ migrations applied.** This branch has several `supabase/migrations/`
> files that are written and committed but have **not** been run against the live DB yet —
> migrations here are applied manually via the Supabase website (see root `CLAUDE.md`), and
> that manual step has been lagging behind the commits. Before trusting a live-DB query result
> against anything this doc or Linear calls "Done," check whether the relevant migration file
> has actually been applied, not just authored. As of 2026-08-26, `20260826150000_zestia_retire_catering_a_la_carte.sql`
> and `20260826160000_zestia_menu_copy_pass.sql` are both unapplied.

---

## Standing principle: normalize, don't add

Every item here is judged on whether it removes a second way of doing something. One email
layout. One spacing scale. One catering predicate. One confirm path. One order-status view.
A change that ships a parallel mechanism instead of replacing one is not done.

`packages/website-core` is **on a deprecation path** — `@zorgo/next` replaces it entirely.
Zestia is the first consumer to move; `amigosstreettacos` and `fronteragrill` follow. Do not
add anything to website-core. Where the two overlap today (`useCart`, `useMenu`, `useLocation`,
`useCateringConfig` are thin wrappers over the same universal stores `@zorgo/next` re-exports),
`@zorgo/next` is the survivor.

---

## Decisions locked (do not relitigate)

- `**CATERING-PLAN.md` at the repo root is void.**  Delete the file.
- **Port target:** a new app at `ZorgoRestaurants/apps/sites/zestia`, vendored `@zorgo/next`,
deployed to a staging worker until parity, then one DNS cutover.
`Zorgo/apps/restaurants/zestia` stays deployable as rollback until the cutover sticks.
- **Catering:** site-local first. Zestia's catering page moves into the new site as its own
code; `<CateringForm/>` is extracted into `@zorgo/next` when a second restaurant needs it.
The port does not wait on package design.
- **Ordering stays on Craver.** Craver remains live and "Order Online" keeps pointing at it.
The Zorgo menu is **browse-only**: real DB data, real item pages, no cart.
- ~~**Order confirm auth:** the emailed token grants **view only** and is not consumed on view.
Confirming requires a signed-in user holding `catering.confirm`.~~ **Superseded 2026-08-26 —
see "Order access tokens" below.** The replacement keeps the part that mattered ("who approved"
is always a real person) and drops the part that didn't (that the person must hold a live
ztech session).
- **Approval data:** derived from the event log. No new columns on `orders` this pass.
- **Food truck:** stays a semi-custom flow. It gets the shared email layout and nothing else —
turning it into an unpaid catering category needs schema work that is out of scope.
- **Design work is not a later pass.** The Modish checklist is built into the port as pages are
written, and its reusable half lands in `@zorgo/next` (see A2).
- **Catering predicate, resolved (ZOR-396):** `Category.is_catering` is the *sole* signal for
whether an order is catering. `per_person` only shapes serving math (headcount vs. flat/tray)
and never gates the predicate — a category-flagged item with `per_person: null` is still fully
catering. For Zestia, category `231` is the one real canonical catering category (234/234
historical catering orders are anchored there); category `232` ("Catering A La Carte") had zero
order history and was retired outright rather than also flagged. Written up in `docs/catering.md`.

---

## Order access tokens — decided 2026-08-26

Design session covering ZOR-398 / ZOR-405 / ZOR-406, which are one piece of work, not three.
Verified against the live DB the same day; the counts and addresses below are real, not
illustrative. Supersedes the struck "Order confirm auth" bullet above.

### The model

**An emailed order link is a session scoped to one order.** A recipient who opens it acts as
themselves — with their own live capabilities — without signing in, and only on that order.
Navigating anywhere else in ztech still requires real auth.

The token is a request parameter, never a session cookie and never a new JWT type. Redis holds
`{ orderId, userId }` (staff) or `{ orderId, customerId }` (customer). At use time the route
resolves `userId → resolveAccess(supabase, userId)` and runs the **ordinary** `authorize()`
against the order's franchise and location. Three things fall out of that and are the reason
for the choice:

- **Capabilities resolve live.** A demoted or removed employee's three-week-old link degrades
on the next click. There is no capability snapshot in the token to invalidate.
- **Scope is structural, not a new field.** Only the order-view routes read tokens, so neither
`Access` nor `authorize` learns anything about order-scoping. Nothing else in the system has
to reason about a new credential shape.
- **Confirm stays one code path.** `POST /orders/:orderId/confirm`'s body becomes an exported
`confirmOrder(order, access)` that both the session route and the token route call. One charge,
one event emit, still no third path — which is what ZOR-398 actually asked for.

### What the token grants

Everything the holder's account can do, refunds included. This was chosen deliberately over a
view+confirm allowlist: the rule "the link makes you you, for this order" is one sentence, and
a rule people can state is one they can reason about. The cost is accepted and stated here —
**a forwarded staff email is a transfer of that person's authority over that order**, and
`orders.refund` moves money. If that ever bites, the fix is a step-up re-auth on money actions,
not a capability allowlist that makes the rule un-stateable.

Customers have no account, so their tokens resolve to no capabilities and the same page renders
read-only. This replaces ZOR-405's planned "customer access by phone number" outright — that
feature is deleted, not deferred.

### Identity is resolved by email address, not by code path

`subscribersForLocation` (`packages/zorgo/backend/notifications/recipients.ts:41`) returns
`Recipient.userId` as **optional**: real staff come from `list_grants` and carry one, while
addresses configured in `franchise_feature_config.notification_emails` are merged in at
`recipients.ts:96-107` with no account attached.

Naively binding tokens to `recipient.userId` therefore breaks on the one franchise that matters.
Zestia's catering config lists five addresses; checked against `permissions` / `auth.users` /
`user_settings` on 2026-08-26:

| Address | Account | `catering_notify.email` | Reached via |
| --- | --- | --- | --- |
| `info@gozestia.com` | manager | `[21,22,23]` | grants — has `userId` |
| `paul@gozestia.com` | manager | `[21,22,23]` | grants — has `userId` |
| `george@gozestia.com` | manager | `[21,22,23]` | grants — has `userId` |
| `kcjayd@gmail.com` | **owner** | *absent → `[]`* | legacy config — **no `userId`** |
| `steve@gozestia.com` | none | — | legacy config — no `userId` |

`catering_notify` defaults to `[]` (opt-in, `schemas/userSettingsSchema.ts:14-19`). The owner
never set it, so the grants pass drops them and the bare address is re-added instead. Bind to
`recipient.userId` and **the owner gets a view-only link while three managers get full ones.**

So: before minting, resolve the recipient's email against accounts holding a grant at this
franchise, and bind the token to that `userId` regardless of which path produced the recipient.
Legacy-vs-real stops being a distinction this feature can observe. An address with no matching
account (`steve@`) mints a view-only token and renders the same page with no actions.

### Never-activated accounts are honored

11 of Zestia's 14 franchise-15 grants have `email_confirmed_at = null` — invited, never
accepted — including `paul@`, `george@`, and `info@`. Their `permissions` rows are live, so
`resolveAccess` returns real manager capabilities for them, and the token will act on that.

This is intentional. Those three **cannot sign into ztech at all today**, so the emailed link is
not a convenience for them, it is their only path to acting on an order. Receiving mail at the
address is the same proof of control that clicking the invite link would have demanded.

### Token lifetime

30 days (the existing `THIRTY_DAYS_SECONDS` in `orderNotifications/trigger.ts`), viewing and
acting alike. Actions additionally refuse once the order is terminal — completed or cancelled —
which the confirm handler already checks. No second clock, no second token. Role changes bite
immediately via live resolution, which is the revocation story.

### Consequences for the notification pipeline

- **Sends become per-recipient — Done.** `sendNotificationEmail`'s `html` was already
`string | ((r: Recipient) => string)`, one send per address when a function. `sendNotificationSms`'s
`body` took the same shape (`notifications/transports.ts`) as part of ZOR-406's SMS-link box —
the batched-send privacy wart is gone from both transports now.
- **Every order email carries a customer link**, not just catering — **ZOR-422, Done 2026-08-27**.
`CustomerCateringRequestEmail`, `CustomerCateringConfirmedEmail`, `StaffCateringConfirmedEmail`, and
`OrderConfirmationEmail` (the walk-up receipt) all mint an order token and render it through the
shared `EmailCta`. This was wider than M3's original catering-only scope and was a deliberate
widening: static status emails are what the link is meant to replace. ZOR-398 shipped staff minting
only; the customer half was never claimed by any issue until ZOR-422 was filed 2026-08-27. A
customer token is `{ orderId }` with no `userId`, which `resolveOrderAccess` already resolves to
zero capabilities — no new payload field, no new purpose string.

### Found while researching, then fixed — ZOR-420 (Urgent), Done 2026-08-26

`GET /orders/:orderId/detail` authorized with `{ locationId, portal: true }` and **no
capability** (`routes/orders.ts:499`). A site token (`type: "site"`) carries `locationIds`, so it
passed. Any visitor to a Zorgo-scaffolded restaurant site could `GET /api/zorgo-token` and then
read any order at that location — customer names, phones, charges. `GET /orders` had the same
hole via `auth!.locationIds` (`orders.ts:78-80`).

**The fix ended up being two fixes, not the ticket's stated one-argument change.** Adding
`capability: "orders.view"` alone to `/detail`'s existing scope would have 403'd every ordinary
franchise dashboard user (owner/manager/staff): that scope never passed `franchiseId`, and
`authorize`'s per-franchise grant lookup can only consult a caller's role at a franchise when
`franchiseId` is in the scope — a plain franchise user has no `portalRole` for the fallback union
to catch. Fixed by resolving `franchiseId` via the same `franchiseOfLocation()` pattern
`refund.ts:34` already used. Separately, `GET /orders` had a branch (no `franchiseId` query
param, not a global portal caller) that ran **no `authorize()` call at all** — capability-gating
only the existing franchiseId branch would have left that path wide open; it needed a new check.

**Also decided in the same pass:** dev-portal `rep`s render `OrderTable`/`OrderPreviewModal` on
`/portal` and were the one real caller that would have broken under a correct fix (`rep` held no
`orders.view`). Confirmed intentional — `rep` now has `orders.view` in `ROLE_CAPABILITIES`
(`packages/zorgo/universal/capabilities.ts`).

Shipped: `apps/zorgo_backend/services/main_service/src/routes/orders.ts`,
`packages/zorgo/universal/capabilities.ts` (+ its test), and a new colocated
`orders.test.ts` (12 cases, site/device/owner/rep × both endpoints). `pnpm test` run: 598
passed, 2 pre-existing failures in `packages/zorgo/backend/messaging/` unrelated to this change.
**Uncommitted as of this writing** — same caveat as the menu-copy migration above: check
`git status` before assuming it has landed.

**Follow-up filed — ZOR-421.** The ticket's "check the neighbours" ask (grep `authorize(` calls
missing a `capability` key) turned up two more likely holes of the identical shape — a site
token's own `franchiseIds` satisfies `reachesTenant` with no capability check:
`routes/metrics.ts:35` (business metrics/analytics, a read) and `routes/marketing.ts:21` (kicks
off a marketing send — a write/spend path, worse). Three more are lower-confidence
(`events.ts:55-58`, `device-auth.ts`'s three `managementRoutes` spots, agent_service's
`alerts.ts:88,176`) — didn't trace what token types can actually reach them. Three others
(`invites.ts:81`, `devices.ts:37`, `sales.ts:35`) were checked and are **not** gaps — each has an
explicit code comment stating the tenant-only check is deliberate. None of ZOR-421 is fixed yet.

### Still open

- **Confirmed by you, but re-check once seen in practice:** an emailed staff link carries refund
authority. The doc records the accepted cost above; if forwarding turns out to be common at
Zestia, step-up re-auth on money actions is the pre-agreed fix.


---

## Track A — platform. Ships to prod continuously, zero Zestia site risk.

**Ship order:** A3 first (fully independent, fastest visible win). A1 + A2 next, in parallel —
they gate the port. A4 gates the menu. A5 and A6 whenever.

### A1 — `@zorgo/next` stops owning `globals.css` *(gates B1)* — **Done, ZOR-391**

`server.ts:styles()` overwrites `app/globals.css` on every prebuild, so a site cannot hold
custom vars, `@font-face`, or brand classes.

- Emit branding into its own generated file; `app/globals.css` becomes hand-owned and
imports it. The Google Fonts `@import` must stay first in the emitted CSS.
- Delete `scaffold/templates/tree/app/globals.css.gen.ts`. It is a **second copy** of the
same generator, and the two disagree: it emits three `@source` lines
(`components.mjs`, `item-page.mjs`, `legal.mjs`) while `server.ts:buildGlobalsCss`
emits only `components.mjs`. Prebuild overwrites the scaffolded file, so **every site
silently loses Tailwind class scanning for the item page and legal pages on its first
`pnpm dev`.** One generator fixes the bug and the feature together.
- Support self-hosted fonts. Zestia ships seven licensed Gotham SSm `.woff` files;
`franchise_branding` for franchise 15 says `fontFamily: "Inter"`, so today the prebuild
would replace the whole type system with a Google import.
- **(ZOR-392, Done)** `writeWranglerToml` learns `[env.staging]`. Zestia's hand-written toml has one; the
generated one does not, so a ported site has no staging worker — which the whole
"gradually push to prod" strategy depends on. Also reconcile `nodejs_compat` vs the
`nodejs_compat_v2` Zestia runs on.
- Vitest for the branding→CSS emitter (derived palette, missing/invalid hex, font param
escaping).

### A2 — Design primitives in `@zorgo/next` *(gates B1, B2)* — **Done, ZOR-402** (branding fix: ZOR-393)

The reusable half of the Modish checklist. Every site inherits these; Zestia is just the first
to use them. Each becomes a token or a component, never a per-site override.


| ID                  | What                                                                        | Lands as                                                                                                                                 |
| ------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| HD-01, HD-02, HD-04 | Heroes are ~240px dividers, mis-cropped, and clip the content below         | One `<PageHero>` with a real height scale, art-directed crops (1920×1080/1920×800 desktop, 800×1200/600×600 mobile), defined bottom edge |
| HD-03               | Page-title label over the photo competes with the image                     | `<PageHero>` renders no title by default                                                                                                 |
| SP-01, SP-02        | Spacing varies section to section; sections center on different widths      | One spacing scale + one `<Section>`/container width. Tailwind default scale only — arbitrary values are the disease being cured          |
| SP-03               | Eyebrow floats ~20px under the banner, unattached to what it labels         | Eyebrow is part of `<Section>`, tighter gap below than above                                                                             |
| TY-01, TY-03        | Body copy runs full container width; headings barely outrank body           | Measure cap + type scale in the theme                                                                                                    |
| TY-02               | Justified text produces rivers                                              | Turn off site-wide; left-align is the default, no opt-in                                                                                 |
| FT-02               | Buttons stretch to ~1200px for two words                                    | Button caps at label + padding; full-width is a mobile-only variant                                                                      |
| NV-01, NV-02        | Seven red nav links compete with the red Order Online pill; no active state | Nav links near-black (`#2E2E2E`), red on hover/active, one red pill; active-page indicator                                               |
| MN-03               | ~35 full-red item panels read as one continuous field                       | Card is the default (`#F1F1F2`); red panel is a reserved featured variant                                                                |
| MN-07               | Menu is a full-width photo per item on mobile                               | Single column, small square thumb left, name + description right                                                                         |
| MB-02, MB-03        | Small tap targets; display type scaled down rather than set                 | Tap-target floor; dedicated mobile steps in the type scale                                                                               |
| FT-01               | Newsletter block and footer sit flush                                       | Falls out of SP-01 once the scale is applied                                                                                             |


- Correct `franchise_branding` for franchise 15. The checklist specifies `#D91418` red and
`#F1F1F2` cards; the DB has `primary: #e51f1f` and `accent: #9943E9` — that purple is not
a Zestia color. Fix the row, not the site.
- Vitest where there's a decision to test (hero size selection, mobile vs desktop type step,
button variant resolution). Pure presentational wrappers don't get tests.

### A3 — Email normalization *(fully independent — ship first)* — **Done, ZOR-390, 400, 401** (plus ZOR-389 doc cleanup)

Two unrelated email systems exist. `packages/zorgo/backend/emails/` has a real shared
`CateringEmailLayout`; `main_service/src/routes/contact/emails/` builds raw HTML strings.

- Promote `CateringEmailLayout` to *the* franchise-branded layout every email uses. It
already takes `franchiseName` + `primaryColor`; the name is now wrong for its scope.
- `OrderConfirmationEmail` takes branding. It is the only order email that renders with no
franchise identity — that is why the receipt reads ugly and off-brand.
- Replace the raw `<p>` staff email in `orderNotifications/trigger.ts:194`
(`cateringConfirmed`) with a template.
- Normalize subjects. Today: `[{location}] — New {franchise} Catering Request — #{code}`
vs `Order Confirmation - {name}`. One builder, one shape.
- Move contact-form, employee-application, and inquiry emails onto the shared layout, and
make them franchise-parameterized rather than Zestia-only. These are the worst-coded of
the set and the most reused by future sites.
- Food-truck quote email onto the same layout. Pricing logic in `contact/quote/pricing.ts`
is untouched.
- **Unify recipients.** `contact/constants.ts` hardcodes `info@gozestia.com`,
`foodtruck@gozestia.com`, and a `from` of `"Zestia Website Contact Form <forms@zorgo.ai>"`,
while catering reads `notification_emails` from franchise feature config. Normalizing the
templates without unifying this leaves the hardcoding in place.
- Delete the dead duplicates: `main_service/lib/OrderConfirmationTemplate.tsx` (nothing
imports it) and the `send-receipt.ts` stub (logs "implementation needed", returns success).
- Vitest per template: branding applied, money/quantity formatting, opt-out footer present
on SMS-adjacent paths, recipient resolution per category.

### A4 — Config registry + Zestia menu data, copy and assets *(gates B2)*

Registry — **Backlog, ZOR-394**:

- Add `preferred_time` to `CateringConfig` (Zestia hardcodes `CATERING_PREFERRED_TIME = "13:15:00"` in `app/catering/page.tsx`).
- Register `catering_bulk_discount`. The row exists in `franchise_feature_config` for
franchise 15 (`{is_active, full_discount_at: 70, maximum_percent_off: 0.1}`) but is not
in `franchiseFeatureConfigs`, so `getFranchiseFeatureConfig` cannot read it.
- Vitest for the new schemas incl. the legacy `notification_email` preprocess.

Data (franchise 15), in a reviewed migration — **Done, ZOR-395** (names/variants/dupes/site_url),
**ZOR-396** (canonical predicate), **ZOR-403** (price reconciliation), **ZOR-404** (copy pass,
migration authored 2026-08-26 — see the unapplied-migrations note above); **ZOR-397**
(photography) still **Backlog**:

- Strip literal newlines and double spaces from item names — 26 of 33 regular items are
affected (`"The Real\n  Greek"`, `"Side\n  Pita"`, `"2oz\n  Spread or Dressing"`).
Slugs survive this; display does not.
- Fix 7 items with **zero variants** → no price, unrenderable: `Greek Fries` (336),
`Greek Pita Chips with Spread` (341), `Side Salad` (342), `Tomato Garlic Peas` (343),
`2oz Spread` (344), `4oz Spread` (345), `Greek Taco Bar` (504).
- **Reconcile prices against the live site before anything goes public.** `French Fries`
is $1.99 in DB vs $4.45 hardcoded. `Greek Fries` exists twice — 336 (no variants) and
505 ($2.99 vs $6.10 hardcoded).
- Dedupe: `Pita Chips` in both 229 and 231; empty duplicate categories 251/252 both named
"Catering".
- Decide on DB items the live site doesn't show (`Chicken Lemon Rice Soup`,
`Homemade Chocolate Chip Cookie`) — publish or retire.
- **MN-04/MN-05 — Done, ZOR-404, but needs a copy/marketing review before it's final.**
Typos fixed (a third, "eights" → "eighths" on `Pita Chips`, turned up beyond the two named
in the ticket); gyros and bowls rewritten to sentence case, hook first. Also folded in
while in there: `Greek Fries` (505) got the description it was missing (it survived the
336/505 dedupe with no copy at all); four `Catering Items` addon rows (`Beverages`,
`Chocolate Chip Cookie`, `Pita Chips`, `Pure Leaf Iced Tea`) got real descriptions;
`Greek Taco Bar` (504) was deleted outright — zero variants, zero references anywhere,
not a real menu item. **This wording is agent-written, not brand-approved.** Apply
`20260826160000_zestia_menu_copy_pass.sql`, run a prebuild so it shows up in
`lib/generated/menu.ts`, and have marketing (or another agent pass) review the live
result — the copy deliberately avoids em dashes throughout, which is one thing to check
stays true if it's revised further. Don't block Track B on this review; it's a content
polish loop that can run in parallel.
- **Photography (ZOR-397, MN-01/02/06) — Backlog. Re-prioritized 2026-08-28: this is now
the only thing between the menu and done.** It used to gate nothing. It does now: B2's menu
board and item pages are built, and they are designed around photography that does not
exist yet, so every card renders a typographic fallback tile today. The code is finished;
the assets are not. **This is Casey's to do — sourcing or re-exporting shots is not agent
work.** Every base item has zero `base_item_images` rows, so the package's image pipeline
has nothing to pull.

  **Asset spec — all four are load-bearing, not preferences.** Mirrored in
  `ZorgoRestaurants/apps/sites/zestia/app/menu/ItemPhoto.tsx`; keep the two in sync.

  1. **Square, 1:1.** Card and item page both crop to `aspect-square`. The old WordPress
  library already is (800×800 / 1024×1024) — reuse it wherever the shot is good.
  2. **≥1080px on the long edge.** Prebuild emits a 384/640/1080 AVIF ladder
  (`ITEM_IMAGE_WIDTHS`); a smaller source upscales into the top rung and goes soft.
  3. **Shot on that item's category color.** The library already does this, by accident and
  unnoticed until now — gyros on Zestia Red `#D91418`, bowls and salads on Fresh Green
  `#BEC531`, sides on Warm Orange `#F47920`. That is why the site now uses the category
  color as the card's photo field: the two grounds match and the seam disappears. Mapping
  lives in `app/menu/menu-theme.ts`. **Check each shot against its item's actual category** —
  `Greek Nachos` (326) sits in Bowls and Salads but its existing shot is on orange, and the
  mismatch is plainly visible on the board. That is MN-01, reproduced exactly.
  4. **No vignette, no glow (MN-02).** The gyro shots fall off from `#D91418` at center to
  ~`#AE1114` in the corners.

  Transparent PNG satisfies 3 and 4 at once and survives an item being recategorized later.
  Prefer it if the set is being re-exported anyway.

  Still outstanding from the original ticket:
  - **MN-06** — three duplicate shots: Build Your Own Bowl / Build Your Own Salad share one,
  Greek Pita Chips / …with Spread share another, Side Salad reuses the Greek Salad shot.
  - Items with no shot at all degrade cleanly (name set in Gotham Black knocked out of the
  category color), so a partial upload is fine — the board does not need all 42 at once.
- **Catering marking.** Category 231 is `is_catering = true`; 232 ("Catering A La Carte",
all 3 items `per_person = false`) and 251/252 are `is_catering = null`. `isCateringOrder`
keys off the category flag, so **an à-la-carte-only order is classified non-catering** and
skips the request/confirm flow into the walk-up receipt path. Inside 231, `Spinach Pies`,
`Beverages`, and `Pure Leaf` have `per_person = null`, so the two predicates disagree
there too. Pick one canonical predicate and make the data satisfy it.
- Set `franchises.site_url = https://gozestia.com` (currently NULL → prebuild emits JSON-LD
with no `url` and no `image`).
- Vitest for the predicate once canonical, including the à-la-carte-only order.

### A5 — Shared `/order/[orderId]` — token/confirm-path prerequisite ZOR-398, the shared page
ZOR-405, and the email button swap ZOR-406 are all code-complete (406 marked Done 2026-08-27);
405 still shows Backlog in Linear as of this writing — its status field lags the code, which
already has `apps/zorgo_site/app/order/[orderId]/page.tsx` and `OrderStatus` shipped
(`be72361b`, 2026-08-26). Re-check Linear before trusting either status.

`GET /orders/:orderId/detail` already returns `DetailedOrder = Order & { events }` and is
used by nothing.

**Read "Order access tokens — decided 2026-08-26" above first.** It settles the auth model
and supersedes several bullets that were here.

- One `OrderStatus` component in `packages/zorgo/universal/components/`, re-exported through
`@zorgo/next`'s components bundle, so ztech, the dev portal, and every scaffolded site render
the same file. Status, timeline, who approved / when / via which path.
- **It never fetches, and it takes a `can` prop.** A restaurant site has no `AuthStore`, so
`useAccess()` is not available to it — ztech passes `useAccess().can`, the token page passes a
predicate over the capability list the server resolved from the token. One prop, no `variant`,
no view modes. Whoever loads the data owns the fetch: `apiFetch` on ztech, an RSC `fetch` on
a site.
- **It owns the event timeline.** `ORDER_EVENT_DISPLAY` is currently duplicated verbatim in
`OrderTable/OrderTable.tsx` and `OrderTable/OrderPreviewModal.tsx` — both import it from here
instead, which is part of A6's cleanup falling out for free.
- ~~Customer access by phone number.~~ **Deleted, not deferred** — every customer email carries
that customer's own token.
- Employee access by `orders.view`; actions gated by the holder's own live capabilities.
- ~~Token must survive view and be consumed only on confirm.~~ The token is **never** consumed.
`peekToken` (a `redis.get` beside the existing `consumeToken` `getdel`) is the whole change;
`consumeToken` keeps its integrations caller.
- **The confirm collapse is a deletion.** `POST /orders/:orderId/confirm` already gates on
`catering.confirm` and already emits `via` + `userId`/`deviceId`. `POST /catering/confirm`
and `apps/zorgo_site/app/catering/confirm/page.tsx` simply go away. There is no merge to
perform — extract `confirmOrder(order, access)` so the token route reuses the body.
- Replace the static confirm button in `FranchiseCateringRequestEmail` with the order URL.
- **Empty state is load-bearing.** `order.catering.confirmed` has exactly 1 row in the whole
DB (from 2026-08-21); `order.canceled` and `catering.charge_failed` have zero. Nearly every
existing order has no approval history and none can be backfilled — the email-link path
never recorded a `userId`. Note `order.realtime_disconnected` has 1012 rows and no `order_id`
by design: filter it out, it is not a gap.
- No index work needed: `events_order_id_idx` (partial, `WHERE order_id IS NOT NULL`) and
`events_name_created_at_idx` already exist; 83,780 rows / 46 MB. The slow query you've hit
is the dev-portal timeline's `count(*)` in `routes/events.ts`, which is a separate fix.
- Vitest: status derivation from an event sequence, approval attribution per `via`, capability
resolution from a token (staff with an account, staff whose address only appears in
`notification_emails`, customer, address with no account at all), terminal-order action
refusal, and that a view never consumes the token.

#### Zestia integration — done 2026-08-28 (ZOR-405's site half; Linear status still says Backlog)

`ZorgoRestaurants/apps/sites/zestia/app/order/` renders the shared component now:
`[orderId]/page.tsx` (RSC fetch of `GET /catering/order/:id?token=`, so nothing renders
before that answers), `OrderPanel.tsx` (the one client piece — confirm, then
`router.refresh()`), `demo/page.tsx` (fixture; no token; `?state=confirmed|rejected`),
and a `layout.tsx` that noindexes the path. `robots.ts` disallows `/order` as well.

Three things that forced in the package, all shipped:

- **`OrderStatus` takes `itemClasses`** — the same `*ItemClasses` slot convention as
`ItemCard`/`OpenStatus`, with ztech's dark chrome as the default, so ztech and the dev
portal render exactly what they did before. Zestia's palette is `ZESTIA_ORDER_STATUS`
in `app/components/brand.ts`, reusing the menu's category colors rather than inventing
a second set of greens and blues. Slots **replace** rather than append, and a site has
to fill nearly all of them: a site reaches this component through `@zorgo/next`'s
*index* bundle, which its Tailwind never scans (`globals.css` only `@source`s
components/item-page/legal), so a class named only in the package defaults never
reaches that site's CSS. That constraint is why "one shared component" here means one
shared *file*, not one shared stylesheet.
- **`@zorgo/next` re-exports it** (`src/index.ts`) plus the `Capability`,
`DetailedOrder` and `EventRow` types the page needs. It lands in the index bundle, not
the components one, because it lives in `@zorgo/universal` — same as the Form kit.
- **`@zorgo/universal`'s `exports` gained an explicit `./components/OrderStatus` entry.**
The `./components/*` glob maps to a directory, which esbuild refuses outright; the
failure surfaces as a `SyntaxError: Unexpected end of JSON input` from a dead esbuild
worker several seconds later, not as the resolve error printed above it.

**No middleware, deliberately.** The token is enforced at the API —
`/catering/order/:orderId` refuses a missing or expired token and one minted for a
different order, and resolves capabilities live, so a customer's token renders the same
page read-only. A site-side check could only be a weaker copy of that one, and the page
fetches before it renders anything. If a hard 404 on `/order/*` without `?token=` is
ever wanted, fold it into the WP-spam middleware B5 already has to write.

**Still open — the link host.** `mintOrderUrl` builds every order link from the single
global `ZORGO_SITE_URL` (ztech). Franchise 15's `site_url` is already
`https://gozestia.com`, but that host still serves the *old* site, which has no `/order`
route — so per-franchise link resolution must not be switched on before the B5 cutover.
Until then, override the var per run.

**Exercising the fan-out without placing an order.** No new script; the existing one
does it. Minting and the site's API calls both go through production Upstash and
`api.zorgotech.com`, so a locally-minted token resolves against the live API and the
emailed link opens against a local site:

```
cd apps/zorgo_backend/services/agent_service
DEV_NOTIFICATION_EMAIL=kcjayd@gmail.com ZORGO_SITE_URL=http://localhost:3000 \
  pnpm replay:notifications <orderCode> [order.catering.requested|order.completed]
```

`DEV_NOTIFICATION_EMAIL` redirects every send to that address and drops SMS entirely
(`notifications/devRedirect.ts`); the CLI vars win over `.env` because dotenv does not
override an already-set variable. Staff tokens are still minted per *real* recipient,
so the copy that lands carries a manager's capabilities and the confirm button is live.
Pick an order to replay with:

```sql
select e.order_id, o.order_code, e.created_at from events e
  join orders o using (order_id) join locations l using (location_id)
 where e.event_name = 'order.catering.requested' and l.franchise_id = 15
 order by e.created_at desc limit 5;
```

### A6 — OrderTable polish → grant franchise access — **Backlog, ZOR-399**

- Fix the accordion's load and empty states in
`packages/zorgo/universal/components/OrderTable/`.
- Then unhide. Note `ztech.page.orders` is **already** in `FRANCHISE_PAGES` (the staff
floor) — this is a UX-readiness gate, not a permissions change.
- `ztech.page.catering` is in no role's list; decide whether franchises get it.

---

## Track B — the port. Staging worker only until B5.

Pages are built to the Modish spec as they're written. There is no redesign pass afterwards.

- **B1** *(Backlog, ZOR-407)* — scaffold `apps/sites/zestia`; port About, Careers, Contact, Terms, Privacy,
Locations; header/footer/theme on the A2 primitives. *Gated on A1 + A2 — both Done, B1 is unblocked.*
  - **TY-01/03** applied to About, FAQ, Careers copy (the doc's worked example is About).
  - **FT-01/02**, **NV-01/02** land here since header/footer are built once.
- **B2** *(Backlog, ZOR-408)* — menu from the prebuilt DB menu, **browse-only**. *Gated on A4 —
registry (ZOR-394) and photography (ZOR-397) are still Backlog; data hygiene/predicate/price
(ZOR-395/396/403) are Done.* **Design pass done 2026-08-28** — board, item pages and the
site-wide control conventions they forced are built; see **Brand system in code** below for
what shipped and why. What is left on B2 is the three boxes below plus ZOR-397's assets.
  - "Order Online" and item CTAs keep pointing at `zestia.craverapp.com`. The package cart
  stays off — enabling it diverts live revenue off Craver. **Done** — the item page's only
  CTA is a Craver link, `submit()` is never called, and the header pill stands down on any
  page that owns its own CTA (`showsOrderCta`, below).
  - Slug redirects. Zestia uses `menuItemNameToSlug(name)` → `/menu/americano`; the package
  uses `menuItemSlug(name, baseItemId)` → `/menu/americano-316`. Every indexed menu URL
  404s without them. Regenerate `sitemap.ts` and `llms.txt`. **Still open** — the new pages
  emit the package's `-316` form, so this is now the live SEO risk on B2.
  - **MN-03/07** come from A2; **MN-01/02/04/05/06** come from A4. Nothing menu-related
  should be fixed in site-local CSS. *Amended:* MN-01/02/03 turned out to be **one layout
  decision**, not three asset fixes — see the category-color finding below. MN-04/05 are
  data (ZOR-404, migration unapplied); MN-06 is still assets.
  - **Not built, deliberately:** `ClientItemForm.tsx`, `EDIT_ITEM_MODAL` in `ModalRegistry.tsx`
  and `/checkout` are stock cart scaffolding and are now unreferenced by the menu. They stay
  dead until Zestia comes off Craver; deleting them is a separate call.
- **B3** *(Backlog, ZOR-409)* — catering page ported site-local, reading `preferred_time` from config instead of
the hardcoded constant.
  - **CT-01** — key-detail strip above the form: party size, notice needed, starting price.
  All three already exist as `minimum_people_required` / `minimum_notice_hours` /
  `minimum_price` in the catering feature config. Read them, don't retype them.
  - **CT-02** — mobile nav label "New catering" → "Catering".
- **B4** *(Backlog, ZOR-410)* — food truck + inquiry forms.
- **B5** *(Backlog, ZOR-411)* — cutover: worker rename, custom domains, redirects live, old worker held as
rollback.
  - Port the WordPress-spam middleware (`/wp-`*, `xmlrpc.php`, `returl`, `page_id` → 410).
  The scaffold has no middleware template.
  - **MB-01** — final review at phone and tablet widths, not just desktop.

---

## Brand system in code

Written 2026-08-28 during B2's design pass. This is the standing answer to "where does a
brand decision live," so B3/B4/B5 don't each invent one. Four things: **where the guide
lives**, **how motion works**, **how a photo and its words relate**, **what a button is**.

The through-line: *a brand rule gets exactly one home, and pages read it rather than
restate it.* Every "why is this here and not there" below is that rule being applied.

### 1. The guidelines are split across two files, on purpose

`franchise_branding` carries **two** values — primary `#D91418`, accent `#A30F12` — which
prebuild writes into `app/generated/branding.css` as Tailwind's `primary`/`accent`. That is
the entire DB-driven half of Zestia Brand Guidelines v2.0. Everything else in the guide is
hand-owned in `app/globals.css`, which prebuild never touches (A1 / ZOR-391):

| Lives in | What | Owner |
| --- | --- | --- |
| `app/generated/branding.css` | `primary`, `accent`, derived `--background`/`--foreground` | prebuild — do not edit |
| `app/globals.css` `@theme` | neutrals + the 8 menu category colors | hand-owned |
| `app/globals.css` `@layer base` | the type scale, TY-01/02/03 | hand-owned |
| `app/menu/menu-theme.ts` | which category gets which color | hand-owned |
| `app/components/brand.ts` | the shape of a control, nav lists, off-site URLs | hand-owned |

Rules that came out of doing it:

- **Two color namespaces, and they never cross.** `brand-*` is site chrome (`brand-grey-1`
is MN-03's card color, `brand-off-black`, `brand-sky`, `brand-red-shade`). `category-*` is
the guide's menu palette and is *only* ever a menu category's color — never a background,
never a border, never "a nice green." The prefix is the enforcement; there is no lint for it.
- **`--foreground` is overridden to `#2E2E2E`.** Prebuild derives `#0a0a0a` from the
background, which is neither of the brand's two blacks. NV-01 and the guide's neutral scale
both name Off Black. Overriding the variable once puts body copy, headings and nav links on
the brand value everywhere, instead of 30 components reaching for `text-brand-off-black`.
- **The type scale is on the bare elements** (`h1`–`h5`, `p`), so a ported page gets TY-01/03
for free rather than each page picking its own size/weight pair. Weights step down per level
and skip a weight between adjacent sizes, per the guide's combining rule.
- **TY-01's measure cap is deliberately not on `p`** — that would clamp card descriptions,
footer text and menu copy. Prose blocks opt in with stock `max-w-prose`.
- **`.text-justify` is redefined to `text-align: left`** (TY-02). Making the utility a no-op
beats agreeing not to use it.
- **One color table, in `menu-theme.ts`.** `categoryTheme(categoryId)` returns
`{ field, ink }` — the category's color and the text color that survives on it. The board,
the category rule, the item page and the option pills all call it. **There is no hex in a
component file anywhere in the menu.**
- **"Never color alone" is structural, not a review item.** Every colored dot, rule, field
and pill sits next to the text it encodes. The order-status page reuses this same palette
(`ZESTIA_ORDER_STATUS.colors` in `brand.ts`) rather than inventing a second set of greens
and blues — one palette, two surfaces.

### 2. Motion: one class, `press`

Defined in `app/globals.css` under `@layer components`. Hover lifts 2px and takes
`shadow-lg`; active sits back down at `scale-98` with `shadow-sm`; 150ms `ease-out`. Every
value is a stock Tailwind step.

- **What wears it:** anything a thumb or cursor *pushes* — menu cards, option pills, the
Order online pill, the order-status confirm button. One class means a card and a button
answer a click identically, which is the entire reason it exists rather than each component
inventing a hover shadow.
- **What must not:** nav links. A link is not a surface; lifting a word off the page reads
as a bug, and NV-01/02 already give nav its own hover and active states.
- **`aria-pressed="true"` stops floating on hover.** A selected option pill is a *state*, not
a surface waiting to be pushed. Same for `:disabled`.
- **A control wearing `press` must not also carry `transition-colors`.** That utility sets
the same property from the utilities layer, wins the cascade, and silently drops the lift.
One class owns the timing of everything that moves on a given element.

**Three Tailwind v4 / Lightning CSS findings, all caught by reading the compiled stylesheet
rather than the source. Any future site-local CSS in this repo hits the same three.**

1. **v4 emits `translate:` and `scale:`, not `transform:`.** `-translate-y-0.5` and
`scale-98` compile to the individual properties, so a `transition-property` listing only
`transform` animates nothing and the lift snaps. The property list must name
`translate, scale` explicitly.
2. **Lightning CSS collapses `translate: none; scale: none; transform: none` into a lone
`transform: none`** — which does not reset the individual properties. The
`prefers-reduced-motion` block was being minified into a no-op. Fix: omit `transform` from
that block so there is nothing to collapse into. Verified in the served CSS.
3. **A utility always beats the components layer**, regardless of the order the class strings
are concatenated in. The package's `Button` base ships `transition-all duration-300`, so
`ZESTIA_BUTTON.base` needs v4's trailing-bang `duration-150!` — without it the button lifts
on the card's shape at twice the card's speed, which is exactly the drift `press` exists to
prevent.

### 3. Image and text are one unit, and the unit is square

**The finding that drove the whole menu design:** the existing WordPress photo library
*already* implements the guide's category color-coding, and nobody had noticed. Corner-pixel
sampling of the old assets: gyros are shot on `#D91418`, bowls and salads on `#BEC531`, sides
on `#F47920` — the guide's menu colors, exactly.

So MN-01 ("orange-background photo dropped into a red panel") is not a photo problem. It is a
*sides* shot rendered on the *gyros* color. Make the card's photo field equal the category
color and the seam disappears with zero asset work — and MN-02 (no halo to crop when the
grounds match) and MN-03 (30 items stop reading as one field of red, because only the photo
area carries color and it changes per section) fall out of the same decision. Three checklist
items, one layout choice.

Everything else about image/text placement follows from that:

- **Square, both surfaces.** The shots are square (800×800 / 1024×1024, centered single
subject). The package's `ItemCustomizationView` crops to `aspect-video`, which decapitates a
plate — that is why the item page body is site-local rather than the package component.
- **The card is one element in two layouts.** Below `sm`: a row, small square thumbnail left,
name/price/description right (MN-07's exact ask, and why a 30-item scroll stays scannable on
a phone). From `sm` up the same element becomes a column and the thumbnail becomes the
full-width photo. `flex h-28 … sm:h-full sm:flex-col` is the whole switch.
- **Row height is enforced, never left to the content.** On mobile the card is exactly as
tall as its thumbnail is wide (`h-28` / `w-28`), so 30 items scroll on one rhythm instead of
stepping with whichever description runs long — the name clamps to one line, the description
to two. On desktop `h-full` makes every card in a grid row match the tallest. Measured at
390px: all 30 cards, 112px.
- **The card body stays Grey 1 (MN-03) no matter what.** Only the photo field is colored.
- **No photo → a typographic tile**, the item's own name in Gotham Black knocked out of the
category color. Not a grey box: an item with no shot still reads as part of the board, and
the same component upgrades itself the moment a `base_item_images` row lands. This is what
makes ZOR-397 a *partial* upload — the board does not need all 42 shots to look finished.
- **`alt=""` on the dish photo.** The name is already the card's heading and the item page's
`h1`; repeating it makes a screen reader say it twice.
- **`sizes` is passed by the caller**, because a 7rem thumbnail and a half-page item photo are
not the same request.

The asset spec this layout depends on lives in **two** places — the ZOR-397 bullet under A4,
and `app/menu/ItemPhoto.tsx` where the layout actually breaks without it. Keep them in sync.

### 4. A button is a shape, and a page gets one

`ZESTIA_BUTTON` in `brand.ts` is the guide's sec. 05 pill: `rounded-full`, all-caps Gotham
Black, `tracking-wider` (= the guide's 5%), `px-8 py-3`. Every one lands on a stock Tailwind
step, so nothing needs an arbitrary value. The package default supplies the `min-h-11`
tap-target floor (MB-02).

- **`secondary` is not "less important."** It is the same pill on a Zestia Red ground —
white field, red text. There is no tertiary, and no ghost variant.
- **One CTA per viewport.** `showsOrderCta(pathname)` silences the header's Order online pill
on `/menu/*`, `/catering` and `/food-truck`. Item pages already end in Order online; catering
and the food truck are quote flows, and sending someone to Craver from either sends them
somewhere that cannot take their booking. Two competing CTAs is NV-01's problem wearing a
different hat: when everything is the primary action, nothing is. **Absent, not dimmed** — a
greyed pill still reads as a thing you failed to click.
  - The prefix is `/menu/` **with the slash**: the board itself has no CTA of its own and
  keeps the header's. When B3/B4 build the catering and food-truck CTAs, their routes are
  already in the silence list — add the new page's own CTA, don't remove the entry.
- **Option pills are not buttons.** They are `press` + `aria-pressed`, built directly on
`useItemCustomization` rather than on the package's `OptionButton`. Reason, and it applies to
**every** package slot-class override in this repo: the package's `cn()` is
`parts.filter(Boolean).join(" ")` — plain concatenation, **no tailwind-merge**. An
`itemClasses` override only *appends*, so `rounded-full` vs. the default `rounded-xl` is
settled by Tailwind's emit order, not by your string. Slots are safe for classes the default
doesn't set; they cannot reliably *replace* one. When the override matters, own the element.

**Two data traps found while building the configurator**, both worth knowing before B3
touches catering options:

- **Category rules, not item rules.** Zestia's Choice of Protein / Choice of Spread hang off
category 227; every gyro's own `rules` array is empty. Anything reading `item.rules` alone
renders a gyro with no choices. `rulesForItem()` in `menu-theme.ts` merges category + item +
variant rules and dedupes by `rule_id`.
- **A listed upcharge is not a charge.** Protein is `max_selection: 3, included_quantity: 3`
(spread is 2/2), but every option still carries `upcharge_price: 300` as a list price — so
rendering the raw number puts "+$3.00" on options that are free. The package's own
`RuleSection` does exactly that. `ruleCharges(rule)` is the predicate: an upcharge only shows
when `included_quantity < max_selection`.

---

## Track C — Square mirroring. Independent of the port; runs any time after A3.

Zestia's paid orders mirror into their own Square account and print on their kitchen
printer. Milestone **M7 · Square mirroring**, issues `ZOR-415`–`ZOR-419`. It is last by
number only so M3–M6 didn't have to renumber — nothing here gates Track B and Track B
does not gate it.

**The engine already exists and already works.** speedybeaver built it 2026-07-21 → 07-24
(`docs/integrations/CONTEXT.md`), it is on `main`, and the live DB shows 13
`integration.pushed` events with zero failures since 2026-07-24, against franchise 11 /
location 15. `pnpm vitest run packages/zorgo/backend/integrations` → 12 passed. What was
never done is pointing it at Zestia (franchise 15 has **no** `integration_connections`
row), plus three defects found auditing it.

- **C1** *(ZOR-415)* — env + webhook wiring audit. No `SQUARE_*` var is set in any local
`.env`; outbound runs in `background_workers` and inbound in `main_service`, and both need
`INTEGRATION_SECRET_KEY` to match or every push fails to decrypt. *Gates the rest.*
- **C2** *(ZOR-416)* — re-verify all four paths on franchise 11 (card, cash, scheduled,
cancel) and correct `CONTEXT.md`, which lists a `client.ts` that doesn't exist, misplaces
`inbound.ts`, and calls Phase 4 unstarted when it shipped. Connection id 8's token expired
2026-08-23, so this run is also the first real exercise of the refresh branch.
- **C3** *(ZOR-417)* — **bug.** `translate.ts` sends `SCHEDULED` + `pickup_at` with no
`prep_time_duration`, and Square activates such an order immediately. A catering order
confirmed Tuesday for Saturday **prints Tuesday**. Contradicts the Phase 0 "hold-fire
confirmed" note — retest, don't trust either.
- **C4** *(ZOR-418)* — **bug.** `adapter.ts` pays Square's own computed total, so any drift
between line-item math and the Stripe total settles silently and the Square ledger
disagrees with Stripe. Reconcile before paying; throw into the existing
`integration.failed` surface.
- **C5** *(ZOR-419)* — connect Zestia's Square, enable **Warren (21) only** for a week,
then Grosse Pointe + Clinton Township. All three took orders today; this is production
traffic. Printing itself is Square-side config (Order Manager + a printer profile with
auto-print), not Zorgo code.

**Scope decision: Square is print-only.** Zorgo marking an order done does not close the
Square fulfillment; tickets stay open in Order Manager and that is accepted. Square→Zorgo
completion does work (`order.fulfillment.updated` → `markKitchenDone`).

Two things Track C does **not** cover, both locked in `docs/integrations/CONTEXT.md`:
Craver orders never enter Zorgo so they never mirror, and every mirrored order goes out as
`PICKUP` with `delivery_address` dropped.

## After the cutover

- **ZOR-412, Backlog** — Extract `<CateringForm/>` from the Zestia site into `@zorgo/next` once a second restaurant
needs catering.
- **ZOR-413, Backlog** — Move `amigosstreettacos` and `fronteragrill` off `website-core` onto `@zorgo/next`.
- **ZOR-414, Backlog** — Delete `packages/website-core`.

## Conflicts to clear

- ~~Delete `CATERING-PLAN.md`.~~ Done (ZOR-389).
- `ZorgoRestaurants/CLAUDE.md` claims `app/globals.css` is hand-edited. **A1 (ZOR-391) shipped
2026-08-21** in this repo, making that claim true — but no such `CLAUDE.md` exists in *this*
repo to correct; it lives in the sibling `ZorgoRestaurants` repo. Still open: confirm/update it
there when B1 (ZOR-407, scaffolds `apps/sites/zestia`) touches that repo.
- ~~`docs/website-core-v2.md` describes website-core as the platform. Supersede or delete.~~
Done (ZOR-389) — superseded with a pointer to this doc.

---

## Progress log

Reconstructed from `git log` on `zestia-v2` (branched off `main` at `a8af67be`, 2026-08-25)
cross-referenced against the 26 Linear issues, so the next agent doesn't have to redo this
archaeology. All commits by Casey.

| Date | Commit | What shipped | Issues closed |
| --- | --- | --- | --- |
| 2026-08-21 | `98649872` "internal components" | `@zorgo/next` design primitives (`PageHero`, `Section`, `NavLink`, `Button`, `AccordionMenu`); split `globals.css` off the prebuild generator and deleted the duplicate `globals.css.gen.ts`; `writeWranglerToml` `[env.staging]`; franchise-15 branding-color fix migration. **This commit also created this doc.** | ZOR-391, 392, 393, 402 |
| 2026-08-22 | `c6380761` "email normalization" | Deleted `CATERING-PLAN.md`; promoted `CateringEmailLayout` to the one franchise-branded layout; converted `contact-form`, `food-truck-quote`, and the raw-HTML `primitives.ts` to it; rewrote `contact/index.ts` + deleted hardcoded `contact/constants.ts` for config-driven recipient resolution; deleted dead `OrderConfirmationTemplate.tsx` and the `send-receipt.ts` stub. | ZOR-389, 390, 400, 401 |
| 2026-08-22 | `e29fa72a` "vars" | `.env.production` for the Zestia site, invite-manager script hardening. Infra housekeeping, not tied to a project issue. | — |
| 2026-08-24 | `66e01bd7` "Create …zestia_menu_data_hygiene.sql" | Franchise-15 menu migration: stripped literal newlines/double-spaces from 26 item names, gave the 7 zero-variant items real variants, deduped items/categories, set `franchises.site_url`. | ZOR-395 |
| 2026-08-25 | `a8af67be` "fix some gay bugs" | **Predicate + price work:** `catering_predicate_and_price_reconciliation.sql`; reworked `getOrderComponentBreakdown`/`getComponentDisplayQuantity` in `cateringUtils.ts` for weight- vs. count- vs. item-type selections. **Bundled alongside, not tracked as separate issues:** a real undercharge bug in Gyro Bar add-on pricing (`rule_items.upcharge_price` was 0/null — order LK7 undercharged), catering fries removal (Zestia can't fulfill fries for catering), a `devRedirect` guard so dev boxes stop emailing/texting real franchise staff, and misc. `messaging/config.ts` / `invites.ts` / `cateringPdf.tsx` fixes. The gyro-pricing migration literally says `ZOR-XXX` in its header comment — it was never filed. | ZOR-396, 403 |
| 2026-08-26 | `cf3c7713` "rid of junk zestia categories" (tip of `zestia-v2`) | Retired category 232 ("Catering A La Carte") outright — zero order history, so hard-deleted rather than also flagged `is_catering`. Rewrote `docs/catering.md` to state the resolved predicate decision (category flag is the *sole* signal; `per_person` only shapes math). | Finishes ZOR-396 |
| 2026-08-26 | *(uncommitted)* `20260826160000_zestia_menu_copy_pass.sql` | ZOR-404: MN-04 typos (3, one beyond the two named in the ticket) and MN-05 sentence-case rewrites for the 31 regular items + real catering-item copy. Extended on request: gave `Greek Fries` (505) the description it never had, wrote copy for the four real `Catering Items` addon rows that had none, deleted `Greek Taco Bar` (504) as a non-item (zero variants/references, confirmed before deleting). | ZOR-404 |
| 2026-08-26 | *(uncommitted)* orders.ts capability fix | ZOR-420: `orders.view` capability check on `GET /orders` and `GET /orders/:orderId/detail`, closing the site-token order-read hole. `rep` granted `orders.view`. New `orders.test.ts` (12 cases). See "Order access tokens" above for what the ticket's stated fix missed. | ZOR-420 |
| 2026-08-26 | `32b4ef67` "condense two confirm paths, dont consume token on use" | ZOR-398: extracted `confirmOrder(order, access)` into `main_service/lib/confirmOrder.ts`, deleted `POST /catering/confirm`, made `peekToken` a non-consuming sibling of `consumeToken`, added `orders/access.ts` (`resolveOrderAccess`), and made `sendNotificationEmail`'s `html` per-recipient (`string \| ((r) => string)`). | Ships ZOR-398 |
| 2026-08-26 | `be72361b` "order status page first pass" | ZOR-405 (page) + most of ZOR-406 (link swap): built `OrderStatus` (`packages/zorgo/universal/components/OrderStatus/`) and `apps/zorgo_site/app/order/[orderId]/page.tsx`, deleted `apps/zorgo_site/app/catering/confirm/page.tsx`, added `packages/zorgo/backend/orders/detail.ts`, swapped `FranchiseCateringRequestEmail`'s `confirmUrl` to `buildOrderUrl` and fixed its preview prop, refactored `OrderPreviewModal` onto the shared `ORDER_EVENT_DISPLAY`. Left the ZOR-406 SMS-link box unchecked. Neither Linear issue's status was updated in this commit. | Ships most of ZOR-405, most of ZOR-406 |
| 2026-08-27 | *(uncommitted)* ZOR-406 + ZOR-422 | Closed ZOR-406's last box: `sendNotificationSms`'s `body` gained the same per-recipient function form as `html`, and the franchise-request staff SMS now carries each recipient's own order link. Implemented ZOR-422 in full: `CustomerCateringRequestEmail`, `CustomerCateringConfirmedEmail`, `StaffCateringConfirmedEmail`, and `OrderConfirmationEmail` all mint an order token (customer sends: `{orderId}`, no `userId`) and render it via the shared `EmailCta`; `StaffCateringConfirmedEmail`'s send moved from one batched render to per-recipient, matching the franchise-request pattern. Both issues marked Done in Linear with a summary comment. `pnpm test` on the 10 touched files: 95 passed. | ZOR-406, ZOR-422 |
| 2026-08-28 | *(uncommitted)* Zestia order page | ZOR-405's site half: `OrderStatus` gained `itemClasses` (dark defaults, so ztech is unchanged) and is exported through `@zorgo/next`; `@zorgo/universal` got an explicit `./components/OrderStatus` export entry; Zestia got `/order/[orderId]` (RSC fetch, token-gated at the API), `/order/demo` (no-auth design fixture, three states), a noindex layout and a `robots.ts` disallow, plus `ZESTIA_ORDER_STATUS` in `brand.ts`. Two repos. See "Zestia integration" under A5. | Ships ZOR-405's site half |
| 2026-08-28 | *(uncommitted)* Zestia menu design pass | ZOR-408's design half, `ZorgoRestaurants` only. New: `app/menu/menu-theme.ts` (the one category→color table, plus `board`/`rulesForItem`/`ruleCharges`/`ruleSubtext`), `app/menu/MenuBoard.tsx`, `app/menu/ItemPhoto.tsx`, `app/menu/[slug]/ItemConfigurator.tsx`. Rewritten: `app/menu/page.tsx` (client → **Server Component**, so the menu finally has `metadata` — it had none) and `app/menu/[slug]/page.tsx` (keeps the package's `menuItemMetadata`/`menuItemStaticParams`/`buildMenuItemJsonLd`, owns the body). Modified: `globals.css` gained the `press` motion scheme, `brand.ts` gained `showsOrderCta`, `Header.tsx` reads it. Verified over CDP against the dev server: 30/30 mobile cards at 112px, header CTA present on `/menu` and absent on `/menu/[slug]`. `tsc --noEmit` clean. **Conventions written up in "Brand system in code" above** — read that before B3/B4. | Ships ZOR-408's design half |


**Migrations authored but not yet applied to the live DB (2026-08-26):** `cf3c7713`'s
`20260826150000_zestia_retire_catering_a_la_carte.sql` and the above `20260826160000_zestia_menu_copy_pass.sql`.
The `cf3c7713` row above describes what that migration *does*, not the DB's current state —
category 232 and its 3 items are still live as of this writing. Don't trust "Done" status (here
or in Linear) as proof a migration ran; check `supabase/migrations/` against the live DB directly.

**Takeaways for the next session:**
- Track A1–A4's *code* infrastructure (globals.css ownership, staging worker config, design
primitives, email normalization, canonical catering predicate) is **entirely shipped**. What's
left in A4 is data/asset work (photography ZOR-397) and a config-registry gap (ZOR-394) — none
of it blocks starting Track B.
- **B1 and B2 are unblocked right now** (A1+A2 done; A4's remaining Backlog items are not on B2's
gate — re-read ZOR-408's full description via `get_issue` to confirm before assuming that).
  *Update 2026-08-28:* B2's design is built. What remains on it is slug redirects +
  `sitemap.ts`/`llms.txt`, and ZOR-397's photography — which the design now genuinely does
  depend on, where it previously depended on nothing. **Read "Brand system in code" before
  writing any site-local CSS or overriding any package slot class**; three of the findings
  there (Tailwind v4 emits `translate:`/`scale:`, Lightning CSS collapses the reduced-motion
  reset, the package's `cn()` has no tailwind-merge) will otherwise be rediscovered the hard way.
- **Linear status lags shipped code more than once now.** ZOR-406 sat "Backlog" through the commit
that did nearly all of it (`be72361b`); ZOR-405's page and component are built but its issue still
reads Backlog as of this writing. Before treating any A5-adjacent "Backlog" issue as unstarted,
check the actual files named in this doc, not just the Linear status field.
- Not everything in the branch's commits is Linear-tracked. If you find code with no matching
issue (the gyro pricing fix, the fries removal, `devRedirect`), that's expected — they were real
bugs found while doing this work, fixed on the spot, and never filed. Don't go looking for a
`ZOR-###` for them.
- **Track C (Square) is not this branch's work.** It was built on `main` in July by
speedybeaver and was never in Linear until 2026-08-26. Don't go looking for it in
`zestia-v2`'s commits, and don't re-derive whether it works — the DB already answers that.
- `main` and `zestia-v2` are one commit apart (`cf3c7713`). Confirm that's still true with
`git log main..zestia-v2` before assuming this branch is otherwise current with `main`.
