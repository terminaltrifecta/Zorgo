# Handoff — homepage generics for `@zorgo/next`

Build a set of generic homepage components in `packages/next/src/components/client/`,
dogfooding each one into **maverickpizza** as it lands. Every component must be generic
enough to drop into **almasgoof** unchanged — if a component only works because of
something specific to Maverick's copy, layout, or brand, it is not done.

Both sites live in the sibling repo `ZorgoRestaurants` (`apps/sites/maverickpizza`,
`apps/sites/almasgoof`) and consume the package as `@zorgo/next`.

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

### 1. `OpenStatus`

"Open until 11pm" / "Closed · opens 11am Tuesday". Pure function over a `Location`'s
fourteen day-fields plus a supplied "now". **Take the current time as a prop or argument
with a default** — a component that reads `Date.now()` internally is untestable and will
mismatch between server and client render.

Highest value per pixel on the list, and the fact AI assistants quote most often. Consumed
by `LocationCard` and by the site header. Note the fourteen flat fields are exactly the
kind of fragmented shape `CLAUDE.md` warns about; keep the helper working over the
canonical `Location` type rather than inventing a `LocationHours` fragment beside it.

### 2. `seo.ts` expansion + the backend route

Per the findings above: new `franchise-info` locations route → `lib/generated/locations.ts`
→ `buildRestaurantJsonLd` gains `address`, `geo`, `telephone`, `openingHoursSpecification`,
and branch entities. `buildRestaurantJsonLd` is pure and already has that contract in its
docblock — keep it pure, it runs at prebuild time.

No UI. Worth more than any component below it.

### 3. `LocationCard` (+ a section wrapper)

One card per location: name, address, `OpenStatus`, click-to-call, directions link, and a
link to that location's page. Reused on the homepage **and** on `/locations` — both sites
already have an `app/locations/page.tsx`. Emits the per-location branch JSON-LD from step 2.

`FindLocation.tsx` already exists in the package (search/filter over `Location[]`) — check
whether the locations page should compose the two rather than growing a third thing.

### 4. Sticky order bar

Persistent mobile CTA. Roughly twenty lines. Must not cover the checkout form's submit
button on small screens — check both sites.

### 5. `FaqAccordion`

Site-authored Q&A as props. `AccordionMenu.tsx` already has the chevron + `useState`
open/close mechanics; extract the shared accordion rather than writing a second one.
Visible content only — skip the `FAQPage` markup per the findings.

### 6. `Gallery`

Interior/food photos. **Note this is the only component here whose content is not in the
data pipeline** — decide up front whether images are site-authored under `public/` (simple,
recommended) or need prebuild localization like item images do (`internal/itemImages.ts`,
which stamps `local_key` and emits 384/640/1080 avif rungs). Do not silently invent a
third image path.

Graceful degradation matters: a gallery with two photos must not look broken next to one
with twelve.

### 7. `ReviewPanel`

Last. Consent-gated behind the existing `CookieConsent`. Brand trust only — no
`aggregateRating` markup.

### Two additions worth folding in

- **`CategoryTiles`** — one tile per menu category linking to `/menu#pizzas`. The
  menu-first layout is the highest-converting pattern in the research, and this is the
  cheap version of it. It is `ItemCard` with a different link target and label; extend
  rather than fork.
- **`MenuItemJsonLd` on the homepage** — `buildMenuItemJsonLd` already exists and the
  featured `ItemCard`s on the front page do not emit it. Google surfaces individual dishes
  with prices from `MenuItem` schema. Free, the data is already rendered.

---

## Prior art in the package

- `ItemCard.tsx` — reference for the class-slot convention, the graceful no-image
  fallback (fixed-ratio box so the card never shrinks), and the `{ item }` vs
  `{ menu, bid }` prop union for picking an entity out of prebuilt data.
- `GridMenu.tsx` — composes `ItemCard`, maps its own slots onto the card's.
- `AccordionMenu.tsx` — accordion mechanics for the FAQ.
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
