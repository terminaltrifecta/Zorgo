# @zorgo-website-core v2 — Platform Planning Document

> synthesizes: currentSpecs.md, plan.md, competitive research (owner.com), open source CLI patterns,
> A/B testing architecture, multi-brand theming, and single-flow Cloudflare + Supabase provisioning

---

## Objectives

- To ship a versioned, publicly installable Node package ( `@zorgo.js`) and accompanying  
CLI (`npx zorgo init`) that allows a developer, with minimal effort:
  - to quickly initialize a readily-deployable skeleton site to Cloudflare.
  - to fetch data from, and send data to the Zorgo backend.
  - to use design tokens in components from franchise branding data.
  - to use any provided Zorgo hooks, functions, and premade components for web developers  
  who want to quickly integrate a restaurant website with Zorgo.
- To ingrain SEO-driving code wherever it can possibly fit.
- To hide all internals of `@zorgo.js` , such as the stores from users who install Zorgo by the Node package
- To push as much relevant web telemetry as possible to Zorgo

The resulting websites should be visually distinct from one another to the untrained eye, yet share  
the same framework (`@zorgo.js`). A new internal deployment (like Mario's Pizza Hangar) and  
a third-party dev building a restaurant site with Zorgo should be using the same framework.

---

## Non-Objectives

- Exposing `@zorgo` (the private package). `@zorgo.js` remains a consumer of it.
- Rebuilding or changing any stores, besides WebsiteCoreStore, if needed.
- To restrict any functions of this package, besides website initialization, to web platforms.  
The next iteration of`@zorgo.js`  should allow for mobile project init, and usage of all of these  
package internals.

---

# I/O

The following numbered points will detail different functions, commands, and tables and how they  
interact with aspects of `@zorgo.js`.

## 1. CLI `npx zorgo init`

Running `npx zorgo init` should guide the developer through a prompted setup and produce a  
deployable Next.js project, optionally linked to Cloudflare, in a single flow.

#### **Required prompted inputs:**

a. Project name (for internal usage)

b. zorgo_site_secret var

#### **Optional prompted inputs:**

c. DNS records

d. Cloudflare account ID + API token (Pages Write scope)

e. Maybe something about the Git project this project lives in

#### **Outputs:**

from inputs a & b:

- Initialized Next.js project structured as below:

from inputs c, d, and e:

- Cloudflare project, possibly with correct DNS records, linked to dev's repo

## 2. Branding System

Initialized websites with npx zorgo init will use a design token from Zorgo to provide different  
Tailwind styles similar to how Gio styles the app. 

*Note A: I'm still unsure how to preserve complex text*  
*styles, such as with leading, kerning, etc.*

*Note B: I don't want to keep any font colors within the branding token. I think the*  
*colors library should be used to determine fonts of the most pleasant contrast to*  
*whatever is behind it. Exact implementation is still TBD.*

*Note C: Franchise logo should be fetched from db. I'm still coming up with how to do this. Ideally,*  
*the client doesn't need to rebuild to see changes if the design token in db updated, however, I also don't want clients to fetch assets/design tokens at runtime.*

**Change** `FranchiseBranding`**:**

```ts
export interface FranchiseBranding {
  design_id: number;
  franchise_id: number;
  primary_color: string; // rgba
--background_color: string; // replaced by primary_color
--primary_text: string; // removed
  secondary_color: string; // rgba, typically for card/component backgrounds + derive important text color with colors library
  accent_color: string; // rgba, typically for borders and to help derive text color with colors library
--accent_text: string; // removed
--background_text: string; // removed
++font_family: string; // name of font family
++font_weight: string; // in px
++border_radius: string // in px
++logo_url: string; // link to logo in our bucket
  created_at?: string;
  updated_ata?: string;
}
```

**Token pipeline (shadcn/ui convention, Tailwind v4 target):**

`npx zorgo init` writes brand values from the DB row into `globals.css` as CSS custom properties,  
then maps them to semantic Tailwind utilities via `@theme inline`. This allows the web developer to correctly color,  
shape, and style the font of a restaurant entirely natively from Tailwind.

```css
/* globals.css — written by zorgo init */
@import "tailwindcss";

:root {
  --primary:            oklch(/* derived from primary_color */);
  --accent:             oklch(/* derived from accent_color */);
  --background:         oklch(/* derived from background_color */);
  --radius:             0.625rem; /* from border_radius */
  --font-sans:          "Inter", sans-serif; /* from font_family */
}

@theme inline {
  --color-primary:             var(--primary);
  --color-primary-foreground:  var(--primary-foreground);
  --color-accent:              var(--accent);
  --color-accent-foreground:   var(--accent-foreground);
  --color-background:          var(--background);
  --color-foreground:          var(--foreground);
  --radius-sm:   calc(var(--radius) - 4px);
  --radius-md:   calc(var(--radius) - 2px);
  --radius-lg:   var(--radius);
  --radius-xl:   calc(var(--radius) + 4px);
  --font-sans:   var(--font-sans);
}
```

---

## 3. Data Flow

### Stores:

Lowest level. For storing fetched data, and how the user interacts with it. Stores cannot be exported or read from @zorgo. 

- Fetches data from [api.zorgo.ai](http://api.zorgo.ai)

### Hooks

Publically accessible hooks for developer use. Exposed in zorgo.js

- Never touches any APIs
- Only level that knows about store existence
- Can read and update store data

### Premade Components

Consumes hooks. 

- Never touches any stores
- Data fetching from zorgo.js hooks
- Fetches styles from Tailwind config + user overrides

### Premade Components

---

## 4. SEO Components

Each generated website must include SEO infrastructure out of the box. Owner.com's model is
instructive here: SEO is baked in from day one at the system level, not bolted on per-site.
The fastest-growing restaurant discovery channel is now AI assistants (LLM crawlability),
not just traditional Google — structure data accordingly.

**Required SEO components (ship in `@zorgo-website-core`):**

- `<ZorgoMetadata>` — injects `<title>`, `<meta description>`, Open Graph tags, and canonical URL
from franchise + menu data in the branding/menu stores. Accepts no required props.
- `<RestaurantSchema>` — renders a `<script type="application/ld+json">` block with the
`Restaurant` structured data type. Fields auto-populated from the DB: name, address, hours,
cuisine, price range, phone, `servesCuisine`, `hasMenu` pointing to the menu route.
- `<MenuSchema>` — renders `Menu` + `MenuItem` structured data for every item in the menu store.
This is the highest-leverage SEO move for restaurant sites: menu items in structured data appear
in rich results and AI-generated local recommendations. Requires the menu to be text-based HTML
(already enforced by the existing `<MenuPage>` component — not PDFs, never images).
- `<BreadcrumbSchema>` — renders `BreadcrumbList` structured data, auto-generated from the
current route.
- Sitemap generation — `app/sitemap.ts` template written by `npx zorgo init`, auto-enumerates
menu item routes, catering pages, and location pages.

**What SEO components must not do:**

- Require manual field entry by the developer — all data comes from the DB via stores
- Produce duplicate canonical tags (middleware must enforce one canonical per URL)
- Block rendering — all schema is injected server-side via Next.js `metadata` exports or
`generateMetadata`, not client-side script injection

---

##  Cloudflare Provisioning

Each restaurant site is its own Cloudflare Pages project (separate repo or monorepo workspace).
Branding is build-time, not runtime — CSS variables are baked into the deployed bundle.

**Env var injection via Cloudflare API:**

```js
// inside zorgo init CLI
await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${accountId}/pages/projects/${projectName}`,
  {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${cfToken}`, // Pages Write scope
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      deployment_configs: {
        production: {
          env_vars: {
            NEXT_PUBLIC_SUPABASE_URL:   { type: 'plain_text',  value: supabaseUrl },
            SUPABASE_SERVICE_ROLE_KEY:  { type: 'secret_text', value: serviceRoleKey },
            NEXT_PUBLIC_FRANCHISE_ID:   { type: 'plain_text',  value: String(franchiseId) },
          },
        },
      },
    }),
  }
);
```

After the PATCH, trigger a deployment via `POST .../pages/projects/{name}/deployments` — env vars
only take effect on next deploy.

**OpenNext / Cloudflare deployment requirement:**
Use `@opennextjs/cloudflare` (not the deprecated `@cloudflare/next-on-pages`). Requires:

- `nodejs_compat` compatibility flag
- Compatibility date ≥ `2024-09-23` (also enables `nodejs_compat_v2`)
- Middleware (for A/B variant assignment) is supported under the Node runtime path

**Caveats:**

- Cloudflare API `null`-delete for env vars has a known bug where deletes don't always reflect
in subsequent reads — verify deletions manually or avoid relying on them in the CLI flow
- `secret_text` vars are write-only after creation; the CLI cannot read them back to verify

---

## 7. Public npm Package

`@zorgo-website-core` (or the `zorgo` package name, check availability) must be publishable to
the npm registry for use by third-party restaurant web developers.

**What ships in the public package:**

- All page-level components (Menu, Cart, Payment, ItemCustomization, LocationSelector, etc.)
- All hooks (useMenu, useCart, usePayment, useTracking, etc.)
- `ZorgoProvider` bootstrap layer
- SEO components (`<ZorgoMetadata>`, `<RestaurantSchema>`, `<MenuSchema>`, `<BreadcrumbSchema>`)
- `<Variant>` A/B wrapper component
- Re-exported types from `@zorgo`
- The `zorgo` CLI bin (`npx zorgo init`)

**What does not ship:**

- Supabase service-role key logic (server-only, stays in the generated app)
- Internal Zorgo backend API details
- Stripe secret keys or Terminal pairing logic

**Versioning:**

- Use `changesets` in the monorepo before public launch — a breaking component API change currently
hits all three restaurant sites simultaneously with no changelog. This is not acceptable for a
public package with third-party consumers.
- Semantic versioning: breaking prop changes = major, new components = minor, fixes = patch
- Ship a `CHANGELOG.md` and maintain it

**Documentation requirement (currently absent — launch blocker):**
At minimum before public release:

- README with install + `npx zorgo init` quickstart
- Props reference for each exported component (auto-generated from TypeScript types via typedoc)
- Theming guide (how to use the token system, how `globals.css` works)
- A/B testing guide (how to add an experiment, how to read results from Supabase)

---

# Technical Briefs

### Brief 1 — Why the V1 "manual stylesheet" problem exists and how v2 fixes it

In V1, components accept stylesheet props or rely on class overrides defined in each restaurant's
`styles.css`. This means: (a) brand values live in two places (the DB and the CSS file), (b) a
component update can break a restaurant's overrides silently, (c) onboarding a new restaurant
requires manually copying and editing the stylesheet.

V2 fixes this by establishing one source of truth: the `FranchiseBranding` row in Supabase.
On `npx zorgo init`, that row's values are written into `globals.css` as CSS custom properties
and mapped to semantic Tailwind utilities. After that, components never need brand props — they
just use `bg-primary`, `text-foreground`, etc. Adding a new restaurant is adding a DB row and
running `zorgo init`. No stylesheet editing required.

### Brief 2 — Why A/B variant assignment must happen in middleware (not client-side)

Client-side experiment libraries assign variants after the browser receives and parses the initial
HTML. This causes a flash of the original content (FOOC) and layout shift when the variant is
injected — both of which are negative Core Web Vitals signals (CLS) and create a poor user
experience. 

Middleware runs at the edge before any component renders. Variant is decided there, stored in
a cookie, and the correct component tree is returned directly in the initial HTML response.
The cookie makes the assignment sticky across page loads. The user never sees the original variant
flash in. This is the same pattern used by Vercel and adapted to Cloudflare via OpenNext.

### Brief 3 — Why structural variants (separate routes) not className swaps

Testing `classA` vs `classB` on the same component tree only measures the impact of a style
choice. Structural variants (e.g. a grid menu layout vs an accordion layout) require different
component trees. Doing this with conditionals inside a shared tree creates: long-lived conditional
code that's hard to clean up, inability to statically generate either variant, and conflated
concerns in the same file.

The route-level approach (`app/menu/page.tsx` = control, `app/menu-v2/page.tsx` = variant) keeps
variants independently deployable, statically generatable, and trivially deletable when the test
ends. Losing variant: `git rm app/menu-v2`. No residual conditionals.

### Brief 4 — Design token surface constraint (why we cap at ~8 tokens)

Industry research on white-label design systems shows token count grows from ~12 at launch to
200+ by the 15th client when there's no discipline about what's allowed to vary. At that point,
nobody on the team can explain what half the tokens control, and maintenance cost exceeds the
efficiency gains of the shared system.

Zorgo's constraint: only `primary`, `accent`, `background` (each with foreground), `font-family`,
`font-weight-heading`, `border-radius`, and `logo-url` are allowed to vary per brand. Everything
else (spacing scale, component-level padding, icon sizes, animation timing) is a system default
and cannot be overridden per-client. New token requests go through a deliberate review, not an
ad-hoc addition to `globals.css`.

### Brief 5 — Cloudflare + OpenNext deployment model

`@opennextjs/cloudflare` wraps Next.js for Cloudflare Pages, running in the Node runtime (not
Edge Runtime). Middleware (used for A/B variant assignment) is supported. ISR and App Router are
supported. The required configuration is two fields in `wrangler.jsonc`:
`compatibility_flags: ["nodejs_compat"]` and `compatibility_date: "2024-09-23"`.

Each restaurant is a separate Cloudflare Pages project. Branding tokens are written into the
project's source files at init time and baked into the build. There is no runtime brand resolution
— the deployed site has one identity. This simplifies caching (pages are fully cacheable per
variant) and eliminates the runtime overhead of resolving a brand from the DB on every request.

### Brief 6 — Public package vs. internal usage: what changes

For internal Zorgo usage, `npx zorgo init` can assume Supabase credentials are already known,
Cloudflare account is Zorgo's, and the template is fixed. The CLI is a convenience script.

For third-party developers, the CLI must: (a) support bringing your own Supabase project,
(b) not require access to Zorgo's Cloudflare account (instead, the dev provides their own
Cloudflare credentials or skips the auto-deploy step), (c) produce a standalone Next.js project
they can host anywhere. The `--skip-cloudflare` flag handles case (b). The generated project
should be portable — not coupled to Zorgo's infrastructure.

The component package itself is the same binary for both audiences. The CLI is what branches.

---

## Open Questions

- What is the intended npm package name? `zorgo`, `@zorgo/web`, `create-zorgo`? Check registry availability.
Also resolve `../packages/website-core/package.json`'s `publishConfig`, which currently points at
GitHub Packages under a different scope entirely (`@terminaltrifecta/zorgo-website-core`) — see
Codebase Cross-References above.
- Does `npx zorgo init` replace, wrap, or run alongside the existing internal onboarding flow at
`../apps/zorgo_site/app/onboarding`, which already writes franchise + branding rows via
`FranchiseDesignStore`? If both stay, they need to agree on one write path so they don't drift.
- Should `npx zorgo init` scaffold a new repo from a template (degit pattern) or install into an existing Next.js project? The plan implies the former, but the latter is useful for devs who've already bootstrapped.
- Is there a `zorgo.config.ts` file format, or does all runtime config come from the DB via `ZorgoProvider`? Recommend the latter (DB as source of truth, config file only for init-time secrets and IDs).
- What is the rollout plan for migrating existing restaurant sites (Amigos, Frontera, Zestia) from V1 to V2? Suggest: migrate `globals.css` first (lowest risk), then audit components one by one for remaining stylesheet props.
- Changesets and a changelog — who owns version bumps? Recommend: any PR that touches `@zorgo-website-core` must include a changeset file, enforced by CI.

