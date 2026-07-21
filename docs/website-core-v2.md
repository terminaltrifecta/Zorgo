# @zorgo-website-core v2 — Platform Planning Document

> synthesizes: currentSpecs.md, plan.md, competitive research (owner.com), open source CLI patterns,
> multi-brand theming, and single-flow Cloudflare + Supabase provisioning

---

## Objectives

- To ship a versioned, publicly installable Node package ( `@zorgo.js`) and accompanying  
CLI (`npx zorgo init`) that allows a developer, with minimal effort:
  - to quickly initialize a readily-deployable skeleton site to Cloudflare Workers.
  - to fetch data from, and send data to the Zorgo backend.
  - to use design tokens in components from franchise branding data.
  - to use any provided Zorgo hooks, functions, and premade components for web developers  
  who want to quickly integrate a restaurant website with Zorgo.
- To ingrain SEO-driving code wherever it can possibly fit.
- To hide all internals of `@zorgo.js` , such as the stores from users who install Zorgo by the Node package
- To push consent-gated, enumerated web telemetry to Zorgo (see section 6)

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

The following points will detail different functions, commands, structure, and tables and how they  
interact with aspects of `@zorgo.js`.

## 1. CLI `npx zorgo init`

Running `npx zorgo init` should guide the developer through a prompted setup and produce a  
deployable Next.js project, optionally linked to Cloudflare Workers, in a single flow.

Deployment targets **Cloudflare Workers via the OpenNext adapter** — the same shape zestia  
already ships: `opennextjs-cloudflare build && wrangler deploy`, driven by a generated  
`wrangler.toml` and `open-next.config.ts`. (Cloudflare deprecated `next-on-pages`; Workers +  
OpenNext is the officially recommended path.)

#### **Required prompted inputs:**

a. Project name (for internal usage)

b. zorgo_site_secret var

#### **Optional prompted inputs:**

c. Custom domain(s) to attach to the Worker. Custom domains attach via wrangler  
config/API (`[[routes]]` with `custom_domain = true`), which requires the customer's  
domain to already be on Cloudflare — the CLI should state that assumption up front.

d. Cloudflare account ID + API token (Workers-scoped: Workers Scripts Edit, plus zone  
edit for custom domains). Used during init only — never persisted to disk.

e. Maybe something about the Git project this project lives in

#### **Outputs:**

from inputs a & b:

- See section 3a.

from inputs c, d, and e:

- Deployed Cloudflare Worker (via `opennextjs-cloudflare build && wrangler deploy`),  
custom domains attached, linked to dev's repo

#### **Robustness:**

- Non-interactive mode: every prompt must be answerable via a flag or env var, so the  
full init flow can run in CI.

*Open: a CI smoke test that runs `zorgo init` → `next build` on every release is proposed*  
*but not yet decided.*

*Open: idempotency on rerun and behavior on partial failure (e.g. Worker created but*  
*domain attachment failed — resume, don't duplicate) are not yet specified.*

## 2. Branding System

Initialized websites with npx zorgo init will use a design token from Zorgo to provide different  
Tailwind styles similar to how Gio styles the app. 

*Note A: I'm still unsure how to preserve complex text*  
*styles, such as with leading, kerning, etc.*

*Note B: No font colors live in the branding token. Foreground/text tokens*  
*(`--primary-foreground`, `--accent-foreground`, etc.) are derived at build time in the*  
*same pipeline that writes `globals.css` — contrast-derived colors only change when the*  
*brand colors change, so no client JS ships for the common case of text sitting on one of*  
*the three flat brand colors. The colors library remains as a runtime fallback for*  
*surfaces where the background is not a flat brand color — gradients or alpha — where a*  
*baked token can't guarantee readable text.*

*Note C: brand tokens stay fully baked into* `globals.css`  
*at build time no runtime token/asset fetching.*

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
++font_weight: number; // unitless 100–900
++border_radius: string // in px
++logo_url: string; // link to logo in our bucket
  created_at?: string;
  updated_at?: string;
}
```

*Open: whether a base `font_size` belongs in the token alongside `font_weight` is not yet decided.*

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

Two separate lifecycles are involved and are easy to conflate: (1) building the `zorgo`
npm package and running the CLI to scaffold a project, and (2) a *deployed* restaurant
site running at runtime in a visitor's browser. Split into two diagrams below — the
previous single-chain version implied generated Pages/Components only ever receive data
once, at generation time, which is true for branding but not for cart/menu/payment data.

### 3a. Build & Scaffold Time (publishing `zorgo`, running `npx zorgo init`)

```mermaid
flowchart TD
  subgraph step1["Layer 1: Internal data layer (not exported from @zorgo.js)"]
    config["Project Config Registry<br/>- Determines what Next.js, React, Node versions projects are initialized with"]
    privateInterfaces["Internal interfaces, stores, schemas, types<br/>- Never to be fully exposed"]
  end

  subgraph step2["Layer 2: zorgo.js — published npm package"]
    hooks["Hooks<br/>- Pre-made, exposed for devs to compose their app with<br/>- Read and update stores at runtime<br/>- Never calls APIs directly"]
    nodeExec["Node Executable<br/>- Invoked by npx zorgo init<br/>- Scaffolds a Next.js project with Zorgo dependencies pinned to latest working version"]
    publicInterfaces["Types<br/>- Public-friendly prop types for components that depend on public hooks<br/>- Generated from a subset of internal types"]
  end

  subgraph step3["Layer 3: Generated Project (written to disk once)"]
    projectConfig["interfaces.ts, tsconfig.json, package.json, globals.css, wrangler.toml, open-next.config.ts<br/>- Barrel export of types from zorgo.js<br/>- Pinned package versions so init'd project works flawlessly"]
    componentsSeed["Starter components & pages<br/>- Copied in as editable examples (menu, payment form, etc.)"]
  end


  step1 --> buildTime["packaged and build time, published to node registry"]
  buildTime --> step2
  nodeExec -->|"scaffolds"| step3
```



Tailwind v4 is CSS-first — there is no `tailwind.config.ts` in the generated project;  
theme configuration lives in the `@theme` block of `globals.css` (section 2). The three  
existing restaurant sites are on Tailwind v3 with config files and will need a v3 → v4  
migration to match the scaffolded shape.

**Examples of key generated files** (mirroring zestia's live deploy setup):

`wrangler.toml`:

```toml
name = "marios-pizza-hangar"
main = ".open-next/worker.js"
compatibility_date = "2024-09-23"
compatibility_flags = ["nodejs_compat_v2"]

[assets]
directory = ".open-next/assets"
binding = "ASSETS"

[vars]
NEXT_PUBLIC_ZORGO_API_URL = "https://api.zorgotech.com"

[[routes]]
pattern = "mariospizzahangar.com"
custom_domain = true
```

`open-next.config.ts`:

```ts
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
```

`package.json` (scripts excerpt):

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "deploy": "opennextjs-cloudflare build && wrangler deploy"
  }
}
```

For `globals.css`, see the token pipeline example in section 2. For `app/sitemap.ts` and  
the SEO config file, see section 4.

*Open: whether every file referenced in this document needs an inline example (e.g.*  
*interfaces.ts, tsconfig.json, the SEO config file) is unclear; the ones above cover the*  
*deploy-critical set.*

### 3b. Runtime (a visitor loads the deployed site)

```mermaid
flowchart TD
  api["api.zorgo.ai"]

  subgraph step1b["Layer 1: bundled inside the published package (not part of the public import surface)"]
    stores["Stores/Store Utilities<br/>- Fetches data from, sends data to, api.zorgo.ai<br/>- Not importable directly by devs"]
  end

  subgraph step2b["Layer 2: zorgo.js"]
    hooks2["Hooks<br/>- Read and update stores<br/>- Mutates UI<br/>- Never calls APIs directly"]
  end

  subgraph step3b["Layer 3: Generated Project, running in the browser / at the edge"]
    components["Components<br/>- Premade, editable (e.g. accordion menu)<br/>- Consumes zorgo.js hooks<br/>- Reads Tailwind theme tokens and prop overrides<br/>- Never touches stores or the API directly"]
    pages["Pages<br/>- Compose components into full routes<br/>- e.g. menu page, payment page"]
  end

  api <-->|"live request / response"| stores
  stores --> hooks2
  hooks2 -->|"imported from the zorgo package"| components
  components --> pages
```



Branding is the one exception to this runtime path, brand tokens are baked into `globals.css` at build/deploy time, not
fetched by `stores` at runtime.

### 3c. Server-side data for rendering & SEO

Menu and franchise data must be **server-rendered** — crawlers and AI recommenders need  
the HTML/JSON-LD in the initial response, so it cannot arrive only through client-side  
stores. The flow: menu + franchise data are fetched server-side (RSC with ISR) for... <-- (not sure what RSC with ISR means. AI made this up)

  
...rendering and SEO, then hydrated into the stores for interactivity. The client-side  
store path in 3b remains the source of truth for everything interactive (cart, checkout,  
live updates).

`app/sitemap.ts` (enumerating menu-item routes, e.g. `menu/[slug]`) likewise requires
build/server-time menu access.

*Note E (proposed, to iterate): franchise information tied to the zorgo site secret can*  
*maybe be pulled at build time via a dedicated `/build-SEO` endpoint — one that calls*  
*other internal routes (e.g. `/fetch/menu`) and pushes the assembled information to the*  
*worker at build time.*

---

## 4. SEO Server Helpers

SEO must exist in server output — hooks run client-side and components are unreliable for
crawlers under streaming and client boundaries. `zorgo.js` therefore ships **server helper
functions**, wired into the App Router's `generateMetadata` export, not a `<ZorgoMetadata>`
component. All possible SEO data is filled out once in a project config file written by
`npx zorgo init`; the helpers read from it plus server-fetched franchise/menu data (section 3c).

**SEO server helpers (ship in** `@zorgo.js`**):**

- SEO project config file — a single generated file where all possible SEO data can be
filled out (name, address, hours, cuisine, price range, phone, social links, etc.).
- `zorgoMetadata()` — returns a Next `Metadata` object (`<title>`, `<meta description>`,
Open Graph tags, canonical URL) from the SEO config + franchise/menu data, for use in
`generateMetadata`. Sub-builders are inserted where relevant, e.g.
`zorgoMetadata().menu()` on the menu page or `zorgoMetadata().breadcrumbs()` per route.
- `buildRestaurantJsonLd()` — returns `Restaurant` structured data for a
`<script type="application/ld+json">` block. Fields auto-populated from the DB: name,
address, hours, cuisine, price range, phone, `servesCuisine`, `hasMenu` pointing to the
menu route.
- `buildMenuItemJsonLd(item)` / menu builder — returns `Menu` + `MenuItem` structured data
for every item. This is the highest-leverage SEO move for restaurant sites: menu items in
structured data appear in rich results and AI-generated local recommendations. Requires
the menu to be text-based HTML (already enforced by the existing `<MenuPage>` component —
not PDFs, never images).
- Breadcrumb builder — returns `BreadcrumbList` structured data, auto-generated from the
current route.
- Sitemap generation — `app/sitemap.ts` template written by `npx zorgo init`, auto-enumerates  
menu item routes, catering pages, and location pages (requires server-time menu access, section 3c).

Devs render the JSON-LD builders into their own server components, so rich SEO information
can be injected into custom components — this resolves the former Note D.

*Note D (updated): the direction is decided — server helpers + `generateMetadata` — but the*  
*exact API shape (`zorgoMetadata()` chaining vs. separate functions, the config file schema)*  
*still needs to be iterated.*

---

## 5. Security Model (`zorgo_site_secret`)

- **Where the secret lands:** the scaffold writes it to `.dev.vars` (local dev) and runs
`wrangler secret put` (deployed Worker). It is read server-side as
`process.env.ZORGO_SITE_SECRET` .
- The scaffold adds `.dev.vars` to `.gitignore`.
- The Cloudflare API token is used during init only and never persisted to disk.
- Secret generation, rotation, and exposure to third-party devs will be expanded upon  
later. Probably from the zorgo dashboard

---

## 6. Telemetry

Telemetry is **consent-gated** — reusing website-core's existing `CookieConsent.tsx` and
`useTracking` — and limited to an enumerated event set rather than "as much as possible":

- page view
- menu view
- add-to-cart
- checkout steps
- order placed

*Note F (tentative): if tracking and/or cookies are used, the scaffold could maybe generate*  
*a basic TOS; the generated TOS should include consent for online ordering, like the three*  
*current tenant websites. Not yet decided.*

---

## 7. Payments

Starter components imply Stripe (already a peer dep), but a scaffolded site needs a way
to actually take payment. Two options:

- The scaffold includes Stripe keys, server API routes (as zestia has in
`app/api/zorgo/`), and webhook handling.
- Payments are proxied through `api.zorgo.ai`, so the scaffolded site never holds Stripe
keys directly.

*Open: this is undecided, currently leaning toward proxying the Stripe API through Zorgo. Unless, devs should have access to stripe keys?*

---

# Package Maintenance

`@zorgo.js` (or the `zorgo` package name, check availability) must be publishable to
the npm registry for use by third-party restaurant web developers.

**Action item:** claim the `@zorgo` org and the `zorgo` package name on npm now — both
were unclaimed as of 2026-07-02 — to prevent squatting before launch.

*Open: the final public package name is undecided. `@zorgo.js` is not a valid npm name*  
*(scopes require `@scope/name`), and the Non-Objectives reserve `@zorgo` for the private*  
*package — so the public name is one of `zorgo`, `zorgo.js`, or `@zorgo/js`. The doc keeps*  
*`@zorgo.js` as a working label until this is settled.*

## Versioning

- Use `changesets` in the monorepo before public launch — a breaking component API change currently
hits all three restaurant sites simultaneously with no changelog. This is not acceptable for a
public package with third-party consumers.
- Semantic versioning: breaking prop changes = major, new components = minor, fixes = patch
- Ship a `CHANGELOG.md` and maintain it

## Update Story

Two distinct update paths for scaffolded projects:

- **Library code** (hooks, stores, helpers) updates via npm. Pinned versions in the
scaffolded project are updated when the zorgo package updates — probably through
breaking-change (major) versions.
- **Copied-in starter components** are shadcn-style: written to disk once as editable
examples, and they never auto-update.

The three current internal restaurant sites will gradually adopt the package's provided  
hooks, for consistency with other public projects.

## Hiding Internals

The mechanism for the "hide all internals" objective is the package.json `exports` map:
only expose `.` and `./cli` ; no subpath to the stores.

## Documentation

- Provide README with install + `npx zorgo init` quickstart
- Provide Props reference for each exported component (auto-generated from TypeScript types via typedoc)
- ProvideTheming guide (how to use the token system, how `globals.css` works)

---

