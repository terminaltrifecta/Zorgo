# Handoff — homepage generics for `@zorgo/next`

Build a set of generic homepage components in `packages/next/src/components/client/`,
dogfooding each one into **maverickpizza** as it lands. Every component must be generic
enough to drop into **almasgoof** unchanged — if a component only works because of
something specific to Maverick's copy, layout, or brand, it is not done.

Both sites live in the sibling repo `ZorgoRestaurants` (`apps/sites/maverickpizza`,
`apps/sites/almasgoof`) and consume the package as `@zorgo/next`.

---

## Status

**1. `OpenStatus` — done (18 Aug 2026), dogfooded into maverickpizza's hero.**
The backend half of step 2 landed with it, because the component could not be fed
without it. Details in "What landed" below.

**2. `seo.ts` expansion — done (18 Aug 2026).** `buildRestaurantJsonLd` now carries
`address`, `geo`, `telephone`, and the full weekly `openingHoursSpecification`, plus
branch linking. Details in "What landed" under step 2.

**3. `LocationCard` — done (18 Aug 2026), dogfooded into maverickpizza's homepage.**
Details in "What landed" under step 3.

**4. Sticky order bar — done (18 Aug 2026), dogfooded into maverickpizza's layout.**
Details in "What landed" under step 4.

**5. `FaqAccordion` — done (18 Aug 2026), dogfooded into maverickpizza's homepage.**
Details in "What landed" under step 5.

**6. `Gallery` — done (18 Aug 2026), dogfooded into maverickpizza's homepage.**
Details in "What landed" under step 6.

**7. `ReviewPanel` — next.**

**Additions — `CategoryTiles` + homepage `MenuItemJsonLd` done (18 Aug 2026),
both dogfooded into maverickpizza.** Details under "Two additions worth folding
in".

---

## Ground rules

**One component at a time.** Land it in the package, dogfood it into maverickpizza,
confirm it renders, then move to the next. Do not build the whole list and integrate at
the end.

**Props in, nothing else.** Every component takes its data as props, sourced from the
prebuild step — exactly like the menu does today:

```tsx
// apps/sites/maverickpizza/app/page.tsx
import { menu } from "../lib/generated/menu";
<ItemCard menu={menu} bid={521} />
```

`scripts/prebuild.ts` → `runPrebuild()` (`packages/next/src/server.ts`) fetches franchise
data at build time and writes typed modules into the site's `lib/generated/`. Components
never fetch. No component in this batch may call the API, read a store, or use
`useEffect` to load anything. Static data in, markup out — that is what keeps these
server-renderable so the content lands in crawler HTML.

**Follow the existing class-slot convention.** Every component ships a matching trio, so
a franchise can retheme it in Tailwind without forking it:

```ts
export type FooItemClasses = Partial<{ slot: string; … }>;
export const FOO_DEFAULT_ITEM_CLASSES: Required<FooItemClasses> = { … };
export function mergeFooItemClasses(overrides?: FooItemClasses) { … }
```

See `ItemCard.tsx` for the reference implementation. `cn` and `money` are already exported
from `components/client/ItemForm/classes.ts` — import them, do not redefine them.

**Export from `components/client/index.ts`.** That file is the `components` tsup entry;
it ships un-obfuscated precisely so the consuming site's Tailwind can scan the class names
(`@source "../node_modules/@zorgo/next/dist/components.mjs"` in the generated
`globals.css`). A component not exported there is invisible to both the site and Tailwind.

**Tests are non-negotiable.** Colocated `*.test.ts(x)`, run `pnpm test` from the Zorgo
repo root. `ItemCard.test.tsx` shows the pattern for testing a component with no DOM
available: these components have no hooks, so you can call them directly and walk the
returned element tree. Test the decisions — an open/closed boundary, a missing-data
fallback, a filter — not the plumbing.

**Local dev loop.** `ZorgoRestaurants/package.json` has `"zorgo": { "localNext": true }`,
which points a pnpm override at `vendor/zorgo-next`. After editing package source:

```bash
cd ~/Documents/GitHub/Zorgo/packages/next && pnpm exec tsup && \
  cp -r dist ~/Documents/GitHub/ZorgoRestaurants/vendor/zorgo-next/
```

Only re-run `pnpm local-next` from the ZorgoRestaurants root if the package's deps or
exports change — the full script wipes `vendor/node_modules` and forces a reinstall.
Flip `localNext` back to `false` and rerun it before committing that repo.

---

## Research findings that drive the priorities

These are load-bearing. Read them before picking an order of work.

### FAQ rich results are dead — build the FAQ anyway, for a different reason

Google restricted `FAQPage` rich results to authoritative government and health sites in
August 2023, then removed them from Search entirely on **7 May 2026**. The Search Console
report followed in June 2026, and API support in August 2026. `FAQPage` is still a valid
schema.org type and leaving markup in place harms nothing, but it buys **zero** SERP real
estate now.

What an FAQ block still does is feed AI answer engines. Multiple 2026 sources name the
on-page FAQ section as one of the things Gemini, ChatGPT, and Perplexity quote directly
when answering "is X open on Sundays" style questions. So: build a visible, readable
accordion for humans and AI crawlers. Do not spend effort on `FAQPage` JSON-LD, and do not
sell it internally as an SEO feature.

### Review panels are a trust asset, not an SEO one

Beyond the consent problem (third-party review embeds set cookies and need to sit behind
`CookieConsent`), Google ignores self-serving review markup — a site cannot mark up
third-party reviews as its own `aggregateRating`. Build it for brand trust or not at all,
and build it last.

### The single biggest win is not a component — it is `seo.ts`

`packages/next/src/seo.ts` → `buildRestaurantJsonLd()` emits `name`, `url`, `image`,
`description`, `servesCuisine`, and the full nested menu. It emits **no `address`, no
`geo`, no `telephone`, and no `openingHoursSpecification`.**

Every 2026 local-SEO source converges on the same four facts deciding whether a restaurant
gets surfaced — in Google's local pack, in voice results, and in AI answers: **hours,
address, menu, book.** We ship one of the four. Restaurants without this structured data
are described as effectively invisible to AI search and voice assistants.

The data mostly exists already. `Location` in `packages/zorgo/universal/interfaces.ts`
carries `address`, `lat`, `lng`, and all fourteen `monday_open` / `monday_close` … fields.
It is simply never plumbed to the site.

**This is where the backend work comes in.** Three concrete gaps:

1. **`/franchise-info/hours/:franchiseId` does not exist.**
   `runPrebuild()` calls it (`server.ts`, the `hours()` function). There is no such route
   in `apps/zorgo_backend/services/main_service/src/routes/franchise-info.ts` — that file
   registers only `/logo`, `/menu`, `/styles`, and `/franchise`. So the call 404s on every
   single build, `fetchData` swallows it ("prebuild: … failed, using defaults"), and
   returns `[]`.

2. **Even if it returned data, `hours()` discards it.** The function awaits `fetchData`
   and returns `void`. Nothing is written to `lib/generated/`. It is a dead fetch.

3. **There is no locations endpoint for sites at all.** `lib/locations.ts` has
   `fetchFranchise` (name, site_url), `fetchLocation` (Stripe fields only), and
   `fetchAllLocationBlocks` (sales tooling). Nothing returns the franchise's public
   locations with address, coordinates, phone, and hours — which is what both the
   locations components and the JSON-LD need.

So the backend half of this handoff is: **add a route to `franchise-info.ts` that returns
the franchise's public locations, each with address, lat/lng, phone, and the fourteen
day-hours fields.** One route can feed hours, locations, and the JSON-LD; do not add three.
Then have `runPrebuild()` write it to `lib/generated/locations.ts` the same way `menu.ts`
is written, and extend `buildRestaurantJsonLd()` to consume it.

For multiple locations, the documented pattern is one parent `Organization`/`Restaurant`
entity plus one branch entity per location, linked with `subOrganization` /
`parentOrganization`, each with a unique `@id`. Do not duplicate identical schema across
every page — the branch nodes belong on the location pages, the parent on the homepage.

### What actually converts on a restaurant homepage

Consistent across sources: ordering access visible above the fold **and** persistent while
scrolling; hours and address visible without a click; HTML menus rather than PDFs so
dish-level content is crawlable; every extra checkout step raises abandonment. Food
photography is the strongest single brand lever — 45% of diners look for food photos, and
36% are put off by bad or missing ones.

Explicitly **not** worth building: hero video (layout shift and mobile data cost),
interstitials and popups, and anything requiring a carousel or map-embed dependency — a
map embed reintroduces the same third-party consent problem as reviews.

---

## The components, in build order

The first three compound: each makes the next cheaper, and together they cover all four
facts people actually search for.

### 1. `OpenStatus` — DONE

"Open until 11pm" / "Closed · opens 11am Tuesday". Pure function over a `Location`'s
fourteen day-fields plus a supplied "now". **Take the current time as a prop or argument
with a default** — a component that reads `Date.now()` internally is untestable and will
mismatch between server and client render.

Highest value per pixel on the list, and the fact AI assistants quote most often. Consumed
by `LocationCard` and by the site header. Note the fourteen flat fields are exactly the
kind of fragmented shape `CLAUDE.md` warns about; keep the helper working over the
canonical `Location` type rather than inventing a `LocationHours` fragment beside it.

#### What landed

**Package** — `packages/next/src/components/client/OpenStatus.tsx`, exported from
`components/client/index.ts` with the class-slot trio. Two pieces:

- `openStatus(location, now)` — pure, exported, and where every decision lives:
  open / opens-today / opens-tomorrow / opens-weekday / `force_close` / no-hours.
  Tested in `OpenStatus.test.tsx` (11 cases, all passing).
- `<OpenStatus location={...} />` — reads the visitor's clock after mount and
  re-checks every 60s. **It renders nothing on the server and on the first client
  render.** A statically built page has no instant that is still true when it is
  served, so baking one in made the hero claim "Open until 9pm" hours after close.
  Passing `now` pins it and makes it render synchronously.

  The cost is that this pill is invisible to crawlers — accepted deliberately, on the
  condition that **step 2 carries the full weekly hours to crawlers via
  `openingHoursSpecification`**. That is now load-bearing, not optional.

**Shared hours math** — `packages/zorgo/universal/utils/locationOrderingAvailability.ts`
gained `locationWindowOn(at, location, dayOffset)` returning `{ day, open, close }`, and
`isLocationClosedByWeeklySchedule` was rebuilt on top of it rather than forked. Two
behaviour changes there, both fixes, and **POS/checkout consume this function**:

- the weekday was read in the *server's* timezone while the times were read in
  `America/New_York`;
- a close at or before the open (an 11pm–2am night) counted as closed all day. It is
  now one continuous window, and "currently open" checks yesterday's window too.

**Backend** — `fetchPublicLocations()` in `main_service/lib/locations.ts` (explicit
column list; the row also carries Stripe ids and `user_id`) behind
`GET /franchise-info/locations/:franchiseId`. This is the one route the handoff asked
for — it feeds hours, locations, and the JSON-LD.

**Prebuild** — `runPrebuild()`'s dead `hours()` function is gone. `locations()` replaces
it and writes `lib/generated/locations.ts`, typed `Location[]`, the same way `menu.ts`
is written. Verified end to end against the live franchise: the real Pizza Hangar row,
address, coordinates and all fourteen hour fields.

**`locations.phone`** — `supabase/migrations/20260818160000_locations_phone.sql` adds the
column the table never had (free text, staff-entered, display only), plus `phone?: string`
on `Location` and in the public select. **Apply the migration before the backend
redeploys** — against a DB without the column PostgREST errors, prebuild swallows it, and
sites build with zero locations. No click-to-call: it competes with online ordering.

**Site** — maverickpizza's hero line was hardcoded "Open daily till 11pm". It is now
`<OpenStatus location={locations[0]} />`.

### 2. `seo.ts` expansion + the backend route — DONE

#### What landed

**`RestaurantInfo.locations`** — `buildRestaurantJsonLd` takes the prebuilt
`Location[]` and branches on how many there are:

- **one** location: its `address`, `telephone`, `geo`, and `openingHoursSpecification`
  go straight onto the `Restaurant` node, because a single-location franchise *is*
  its storefront.
- **several**: the parent gains `@id` (`<url>#restaurant`) and a `subOrganization`
  array of `@id` references only. The full branch nodes belong on the location pages —
  duplicating them on every page is the thing the research explicitly warns against.

**`buildLocationJsonLd(location, info)`** — the branch node for a location page:
`@id` = `<url>#location-<id>`, `parentOrganization` pointing back at the parent, and
the same facts. Step 3's `LocationCard` emits this; nothing consumes it yet.

**`openingHoursSpecification(location)`** — exported and pure. Days sharing a window
are grouped into one entry's `dayOfWeek`; a day missing either half is absent, which
is how schema.org spells "closed". This is the crawler-facing hours the `OpenStatus`
pill deliberately does not provide, so the step 1 debt is paid.

**`wallTime`** — the `"11:00:00+00"` → `"11:00"` rule was private inside
`locationOrderingAvailability.ts`. Exported rather than reimplemented in `seo.ts`;
`locationWindowOn` now calls it too.

**Prebuild** — `locations()` returns its rows as well as writing them, and
`runPrebuild()` passes them into `jsonLd()`. A locations fetch failure degrades to
`[]`, so the JSON-LD loses the location facts rather than failing the build.

**Site** — nothing to change. `layout.tsx` already embeds `restaurantJsonLd`; the
next prebuild regenerates `jsonld.ts` with the new fields.

**Known limit** — `location.address` is one staff-typed string, so it ships as
schema.org's `Text` form rather than a `PostalAddress`. Marked with a `ponytail:`
comment; splitting it needs a structured column, not a parser.

**Tests** — `packages/next/src/seo.test.ts`, 8 cases: day grouping, the overnight
window, a half-set day, no hours at all, the one-vs-many location branch, empty
locations, a half-backfilled coordinate, and the branch/parent link.

### 3. `LocationCard` (+ a section wrapper)

One card per location: name, address, `OpenStatus`, click-to-call, directions link, and a
link to that location's page. Reused on the homepage **and** on `/locations` — both sites
already have an `app/locations/page.tsx`. Emits the per-location branch JSON-LD from step 2.

`FindLocation.tsx` already exists in the package (search/filter over `Location[]`) — check
whether the locations page should compose the two rather than growing a third thing.

#### What landed

`packages/next/src/components/client/LocationCard.tsx`, exported from
`components/client/index.ts` with one class-slot trio covering both exports:

- `<LocationCard location href? now? info? />` — a header (name + `OpenStatus`) over a
  divided stack of tappable rows: address opens directions, phone dials, and the last
  row leads to the location's page. Every field is optional in the data and each row
  drops out on its own, so a location with only a name still renders a whole card.
  Directions prefer `lat`/`lng` and fall back to the address string.
- `<LocationsSection locations title? href? />` — the grid. `href` is a builder
  `(location) => string`, omitted when the site has no per-location pages; nothing
  renders for an empty list.

**JSON-LD is opt-in.** Passing `info` makes the card emit `buildLocationJsonLd`.
Left unset it emits nothing — a lone location's facts are already on the parent
`Restaurant` node from step 2, and duplicating branch nodes on every page is what
the research warns against. Turn it on when per-location pages exist.

**Whole rows are the links** (revised 18 Aug 2026) — the first pass mixed underlined
sentence-case links with plain text and used weights Oswald does not ship, so the card
read as a different site from the rest of maverickpizza. It is now one register: bold
name, everything else a `MapPin`/`Phone`/`Store` row at the same size, the whole row
hit-target. **Phone dials** — the earlier display-only decision (calling competes with
online ordering) was reversed on request; a locator card is where people expect to call.
The `address`/`phone`/`actions`/`action` slots are gone, replaced by
`header`/`status`/`rows`/`row`/`rowIcon`/`rowText`.

**`/locations` was left alone.** Both sites' page is the *ordering* location picker
built on `FindLocation`, which is a different job from a public info card. Composing
the two is a real question but it is a locations-page task, not this one.

**Tests** — `LocationCard.test.tsx`, 9 cases: coordinate vs address directions, the
encoding, the empty row stack, the `tel:` row and its absence, the pinned-clock status,
JSON-LD on and off, empty section, and the per-card href builder.

**Site** — maverickpizza's homepage gained a `Locations` section under the hero. The
hero's `OpenStatus` pill and the taped interior photo were removed (18 Aug 2026): the
status now lives only on the location cards, where it belongs to a specific store.

### 4. Sticky order bar — DONE

Persistent mobile CTA. Roughly twenty lines. Must not cover the checkout form's submit
button on small screens — check both sites.

#### What landed

`packages/next/src/components/client/StickyOrderBar.tsx`, exported from
`components/client/index.ts` with the class-slot trio.

- `<StickyOrderBar href? label? hideOn? />` — `md:hidden`, fixed to the bottom, one
  link. Defaults `/menu` + "Start your order".
- **It hides itself on `/checkout` and anything under it**, rather than each site
  remembering to leave it out — that is the "must not cover the submit button"
  requirement, and both sites' checkout lives at the same path. `hideOn` overrides
  the list; `stickyOrderBarHidden(pathname, hideOn)` is the pure predicate and is
  exported for the same reason `openStatus` is.
- It renders an `h-20 md:hidden` spacer beside the fixed bar so the page's last
  content is not left underneath it. Sites need no body padding.

**Known overlap** — `CookieConsent` is also `bottom-0`, at `z-[9999]`, so it covers
the bar until dismissed. Left as is: consent is transient and outranks the CTA.

**Tests** — `StickyOrderBar.test.tsx`, 7 cases: the route-and-descendants hide, a
route that merely shares a prefix, an unknown pathname, the checkout render, the
default and custom CTA, and a site-supplied `hideOn`.

**Site** — maverickpizza renders it from `app/page.tsx` (18 Aug 2026): it is a
homepage-only CTA there, so the layout-level render — and with it the `hideOn`
checkout guard — is unused on that site. The hero's own "Start your order" button
is `hidden md:inline-flex`, since the sticky bar already covers mobile. Its homepage
was also reordered (hero → favorites → locations) and the two lorem-ipsum placeholder
cards were removed.

### 5. `FaqAccordion` — DONE

Site-authored Q&A as props. `AccordionMenu.tsx` already has the chevron + `useState`
open/close mechanics; extract the shared accordion rather than writing a second one.
Visible content only — skip the `FAQPage` markup per the findings.

#### What landed

**`Accordion.tsx`** — `AccordionSection`, the extracted mechanics: `useState`, the
chevron, and the collapsed body. `AccordionMenu`'s `MenuCategory` was rebuilt on it
rather than forked, so there is one accordion in the package, not two. Its `title` is
a `ReactNode`, not a string, so each consumer supplies its own heading level (`h2`
for a menu category, `h3` for a question) — that is the only reason a slot for the
title is absent. Exported from `components/client/index.ts` alongside the rest.

**The collapsed body is `hidden`, not unmounted.** That is load-bearing for this
component, not an implementation detail: the whole reason to build an FAQ in 2026 is
that AI answer engines quote the answers, and they only quote what is in the HTML.

**`FaqAccordion.tsx`** — `<FaqAccordion faqs title? defaultOpen? />` with the
class-slot trio. `faqs` is `{ question, answer }[]`, authored by the site — there is
no franchise-level FAQ in the data model and inventing one is a backend feature, not
this component's job. `defaultOpen` takes an index; nothing is open by default.
Nothing renders for an empty list. **No `FAQPage` JSON-LD**, per the findings —
Google removed FAQ rich results from Search in May 2026.

**Tests** — `FaqAccordion.test.tsx`, 6 cases: the empty list, answers present in the
markup while collapsed, everything closed by default, `defaultOpen` opening exactly
one and the right one, the absence of JSON-LD, and the optional heading.

**Site** — maverickpizza's homepage gained a "Before you fly" section under the
locations with four questions.

### 6. `Gallery` — DONE

Interior/food photos. **Note this is the only component here whose content is not in the
data pipeline** — decide up front whether images are site-authored under `public/` (simple,
recommended) or need prebuild localization like item images do (`internal/itemImages.ts`,
which stamps `local_key` and emits 384/640/1080 avif rungs). Do not silently invent a
third image path.

Graceful degradation matters: a gallery with two photos must not look broken next to one
with twelve.

#### What landed

**Site-authored under `public/`**, the recommended branch. `<Gallery images title?
sizes? />` takes `{ src, alt }[]` and hands each straight to `next/image`. No prebuild
involvement: these photos have no franchise row to hang off, so there is nothing for
`runPrebuild()` to fetch and nothing for `itemImages.ts` to localize. If a franchise
ever uploads gallery photos through the dashboard, that is a data-model change and
the component takes the same props on the other side of it.

**Degradation is `flex-wrap` + `grow`, not a column count.** A three-photo gallery
fills its row instead of leaving a fourth-column hole; twelve photos wrap into full
rows. `basis-64` sets the smallest a photo shrinks to before wrapping. This is the
whole reason the list is not a `grid` like `LocationsSection` — the location grid
has a title and rows to fill dead space, a photo grid does not.

`alt` is required rather than optional. A decorative-photo escape hatch is one
`alt=""` away and does not need a prop.

**Tests** — `Gallery.test.tsx`, 4 cases: the empty list, one figure per photo with
its alt text, the growing row, and the optional heading.

**Site** — maverickpizza's homepage gained an "Inside the hangar" section between
the favorites and the locations, using the three photos already in its `public/images`
(one of which, the taped interior shot, was pulled out of the hero in step 3 and had
been unused since).

### 7. `ReviewPanel`

Last. Consent-gated behind the existing `CookieConsent`. Brand trust only — no
`aggregateRating` markup.

### Two additions worth folding in

- **`CategoryTiles` — DONE.** One tile per menu category linking to `/menu#pizzas`.

  `ItemCard` was extended, not forked: it gained `href` (overrides the
  `/menu/[slug]` target) and `label` (overrides the displayed name and the
  no-image tile's text). `CategoryTiles.tsx` composes it the way `GridMenu`
  does, with its own class-slot trio. The price is not switched off with a prop
  — the tile maps `price`/`oldPrice` to `hidden`, which is what the slot
  convention is for.

  A tile borrows the photo of the first item in the category that has one and
  falls back to the first item, so a category of photo-less items still renders
  as a typographic tile. Empty categories are skipped; nothing renders when none
  are left. `menuHref` moves the anchors off `/menu`.

  **The anchors needed targets.** `AccordionSection` gained an optional `id`,
  and both `AccordionMenu` and `GridMenu` now stamp
  `menuItemNameToSlug(category.name)` on each category — the same slug
  `categoryAnchor` builds. (That util is named for items but is a plain
  name→slug; reused rather than duplicated.)

  **Known limit** — the accordion menu is collapsed by default, so an anchor
  lands on the category header rather than an open list. Opening the section
  from `location.hash` is client-side work nobody has asked for yet.

  **Tests** — `CategoryTiles.test.tsx`, 6 cases: no category with items, the
  per-category anchor, the skipped empty category, the borrowed photo, the
  photo-less fallback plus the category label, and a custom `menuHref`. Two
  cases added to `ItemCard.test.tsx` for `href`/`label` and the JSON-LD toggle.

- **`MenuItemJsonLd` on the homepage — DONE, but it is near-redundant.**
  `ItemCard` gained an opt-in `jsonLd` prop that emits `buildMenuItemJsonLd`
  beside the card, and maverickpizza's featured cards pass it. **Note the
  layout-level `restaurantJsonLd` already carries every menu item as a
  `MenuItem` node under `hasMenu`, on every page including the homepage** — so
  this adds duplicate nodes for the four featured dishes rather than new facts.
  It is off by default for that reason. If it turns out to buy nothing, deleting
  the prop is a one-line revert.

---

## Prior art in the package

- `ItemCard.tsx` — reference for the class-slot convention, the graceful no-image
  fallback (fixed-ratio box so the card never shrinks), and the `{ item }` vs
  `{ menu, bid }` prop union for picking an entity out of prebuilt data.
- `GridMenu.tsx` — composes `ItemCard`, maps its own slots onto the card's.
- `Accordion.tsx` — `AccordionSection`, the shared open/close mechanics.
- `CategoryTiles.tsx` — composes `ItemCard` via its `href`/`label` overrides.
- `AccordionMenu.tsx` — composes `AccordionSection`; maps its own slots onto it.
- `FindLocation.tsx` — existing search over `Location[]`.
- `CookieConsent.tsx` — the gate any third-party embed sits behind.
- `ItemForm/classes.ts` — shared `cn` and `money`.

## Sources

- [Search Engine Journal — Google drops FAQ rich results](https://www.searchenginejournal.com/google-drops-faq-rich-results-from-search/574429/)
- [The HOTH — why FAQ content still matters](https://www.thehoth.com/blog/google-faq-rich-results-deprecated/)
- [EmbedSocial — LocalBusiness schema for multiple locations](https://embedsocial.com/blog/local-business-schema-for-multiple-locations/)
- [DoorDash — restaurant homepage best practices](https://merchants.doordash.com/en-us/blog/restaurant-homepage)
- [Chowly — 7 elements of a high-converting restaurant website](https://chowly.com/resources/blogs/restaurant-website-design-7-elements-of-a-high-converting-restaurant-website/)
- [Mindshare — Google AI Mode and local restaurant SEO](https://www.mindshare.consulting/blog/local-restaurant-seo-google-ai-mode/)
- [Junia — AI SEO for restaurants checklist](https://www.junia.ai/blog/ai-seo-for-restaurants)
