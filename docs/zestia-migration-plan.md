# Zestia → `@zorgo/next` migration plan

Working doc spanning `Zorgo` and its sibling `ZorgoRestaurants`. Two tracks so Zestia
isn't blocked on the port. **Delete this file when the last box is ticked.**

> Verified against code and the franchise-15 DB on 2026-08-21.
> Design source: *gozestia.com — web brand and design change checklist*, Modish Creative Co.,
> Aug 2026 (`~/Downloads/zestiafeedback.pdf`). Its IDs (HD/SP/TY/FT/NV/MN/CT/MB) are used below.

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
- **Order confirm auth:** the emailed token grants **view only** and is not consumed on view.
Confirming requires a signed-in user holding `catering.confirm`, so "who approved" is always
a real person.
- **Approval data:** derived from the event log. No new columns on `orders` this pass.
- **Food truck:** stays a semi-custom flow. It gets the shared email layout and nothing else —
turning it into an unpaid catering category needs schema work that is out of scope.
- **Design work is not a later pass.** The Modish checklist is built into the port as pages are
written, and its reusable half lands in `@zorgo/next` (see A2).

---

## Track A — platform. Ships to prod continuously, zero Zestia site risk.

**Ship order:** A3 first (fully independent, fastest visible win). A1 + A2 next, in parallel —
they gate the port. A4 gates the menu. A5 and A6 whenever.

### A1 — `@zorgo/next` stops owning `globals.css` *(gates B1)*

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
- `writeWranglerToml` learns `[env.staging]`. Zestia's hand-written toml has one; the
generated one does not, so a ported site has no staging worker — which the whole
"gradually push to prod" strategy depends on. Also reconcile `nodejs_compat` vs the
`nodejs_compat_v2` Zestia runs on.
- Vitest for the branding→CSS emitter (derived palette, missing/invalid hex, font param
escaping).

### A2 — Design primitives in `@zorgo/next` *(gates B1, B2)*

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

### A3 — Email normalization *(fully independent — ship first)*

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

Registry:

- Add `preferred_time` to `CateringConfig` (Zestia hardcodes `CATERING_PREFERRED_TIME = "13:15:00"` in `app/catering/page.tsx`).
- Register `catering_bulk_discount`. The row exists in `franchise_feature_config` for
franchise 15 (`{is_active, full_discount_at: 70, maximum_percent_off: 0.1}`) but is not
in `franchiseFeatureConfigs`, so `getFranchiseFeatureConfig` cannot read it.
- Vitest for the new schemas incl. the legacy `notification_email` preprocess.

Data (franchise 15), in a reviewed migration:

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
- **MN-04** — typos live in `base_items.description`: "with a chocie of two spreads" →
"choice"; "The perfect compliment to a gyro" → "complement".
- **MN-05** — descriptions are Title Case ingredient lists ("Fresh Pressed Pita, Shaved
Lamb, Tomatoes…"). Rewrite to sentence case, lead with the hook. This is a DB copy pass,
not a UI one.
- Upload item images — **every base item has zero `base_item_images` rows**, so the
package's image pipeline has nothing to pull. Upload the **corrected** assets, once:
  - **MN-01** — shots ship with their own orange field and land on a red panel. Re-export
  transparent PNG, or standardize one background across the library.
  - **MN-02** — strip the glow/vignette. Hard edges on flat brand color.
  - **MN-06** — three duplicate shots: Build Your Own Bowl / Build Your Own Salad share one,
  Greek Pita Chips / …with Spread share another, Side Salad reuses the Greek Salad shot.
- **Catering marking.** Category 231 is `is_catering = true`; 232 ("Catering A La Carte",
all 3 items `per_person = false`) and 251/252 are `is_catering = null`. `isCateringOrder`
keys off the category flag, so **an à-la-carte-only order is classified non-catering** and
skips the request/confirm flow into the walk-up receipt path. Inside 231, `Spinach Pies`,
`Beverages`, and `Pure Leaf` have `per_person = null`, so the two predicates disagree
there too. Pick one canonical predicate and make the data satisfy it.
- Set `franchises.site_url = https://gozestia.com` (currently NULL → prebuild emits JSON-LD
with no `url` and no `image`).
- Vitest for the predicate once canonical, including the à-la-carte-only order.

### A5 — Shared `/order/[orderId]`

`GET /orders/:orderId/detail` already returns `DetailedOrder = Order & { events }` and is
used by nothing.

- Shared status + approval component: paid / rejected / awaiting approval, who approved,
when, via which path. Management view and customer view off one component.
- Customer access by phone number.
- Employee access by `orders.view`; confirm action gated on `catering.confirm`.
- **Token semantics change:** `POST /catering/confirm` currently calls `consumeToken`, so
the first click burns the link and the second manager to open the email sees "Invalid or
expired". Token must survive view and be consumed only on confirm.
- **Collapse the two confirm paths.** `orders.ts :orderId/confirm` and `catering.ts /confirm`
each call `chargeCateringOrder` and each emit `catering.confirmed`. Do not add a third.
- Replace the static confirm button in `FranchiseCateringRequestEmail` with the order URL.
- **Empty state is load-bearing.** `order.catering.confirmed` has exactly 1 row in the whole
DB (from 2026-08-21); `order.canceled` and `catering.charge_failed` have zero. Nearly every
existing order has no approval history and none can be backfilled — the email-link path
never recorded a `userId`.
- No index work needed: `events_order_id_idx` (partial, `WHERE order_id IS NOT NULL`) and
`events_name_created_at_idx` already exist; 83,780 rows / 46 MB. The slow query you've hit
is the dev-portal timeline's `count(*)` in `routes/events.ts`, which is a separate fix.
- Vitest: status derivation from an event sequence, approval attribution per `via`, phone
authorization (match and mismatch), token-view-does-not-consume.

### A6 — OrderTable polish → grant franchise access

- Fix the accordion's load and empty states in
`packages/zorgo/universal/components/OrderTable/`.
- Then unhide. Note `ztech.page.orders` is **already** in `FRANCHISE_PAGES` (the staff
floor) — this is a UX-readiness gate, not a permissions change.
- `ztech.page.catering` is in no role's list; decide whether franchises get it.

---

## Track B — the port. Staging worker only until B5.

Pages are built to the Modish spec as they're written. There is no redesign pass afterwards.

- **B1** — scaffold `apps/sites/zestia`; port About, Careers, Contact, Terms, Privacy,
Locations; header/footer/theme on the A2 primitives. *Gated on A1 + A2.*
  - **TY-01/03** applied to About, FAQ, Careers copy (the doc's worked example is About).
  - **FT-01/02**, **NV-01/02** land here since header/footer are built once.
- **B2** — menu from the prebuilt DB menu, **browse-only**. *Gated on A4.*
  - "Order Online" and item CTAs keep pointing at `zestia.craverapp.com`. The package cart
  stays off — enabling it diverts live revenue off Craver.
  - Slug redirects. Zestia uses `menuItemNameToSlug(name)` → `/menu/americano`; the package
  uses `menuItemSlug(name, baseItemId)` → `/menu/americano-316`. Every indexed menu URL
  404s without them. Regenerate `sitemap.ts` and `llms.txt`.
  - **MN-03/07** come from A2; **MN-01/02/04/05/06** come from A4. Nothing menu-related
  should be fixed in site-local CSS.
- **B3** — catering page ported site-local, reading `preferred_time` from config instead of
the hardcoded constant.
  - **CT-01** — key-detail strip above the form: party size, notice needed, starting price.
  All three already exist as `minimum_people_required` / `minimum_notice_hours` /
  `minimum_price` in the catering feature config. Read them, don't retype them.
  - **CT-02** — mobile nav label "New catering" → "Catering".
- **B4** — food truck + inquiry forms.
- **B5** — cutover: worker rename, custom domains, redirects live, old worker held as
rollback.
  - Port the WordPress-spam middleware (`/wp-`*, `xmlrpc.php`, `returl`, `page_id` → 410).
  The scaffold has no middleware template.
  - **MB-01** — final review at phone and tablet widths, not just desktop.

---

## After the cutover

- Extract `<CateringForm/>` from the Zestia site into `@zorgo/next` once a second restaurant
needs catering.
- Move `amigosstreettacos` and `fronteragrill` off `website-core` onto `@zorgo/next`.
- Delete `packages/website-core`.

## Conflicts to clear

- ~~Delete `CATERING-PLAN.md`.~~ Done (ZOR-389).
- `ZorgoRestaurants/CLAUDE.md` claims `app/globals.css` is hand-edited. It is overwritten by
prebuild today. A1 makes the doc true; update it in the same change. Still open — no such
`CLAUDE.md` exists in this repo yet to correct; revisit when the CSS ownership work (A1) lands.
- ~~`docs/website-core-v2.md` describes website-core as the platform. Supersede or delete.~~
Done (ZOR-389) — superseded with a pointer to this doc.

