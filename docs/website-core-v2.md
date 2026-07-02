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

The following points will detail different functions, commands, structure, and tables and how they  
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

- See section 3a.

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
    projectConfig["interfaces.ts, tsconfig.json, package.json, tailwind.config.ts<br/>- Barrel export of types from zorgo.js<br/>- Pinned package versions so init'd project works flawlessly"]
    componentsSeed["Starter components & pages<br/>- Copied in as editable examples (menu, payment form, etc.)"]
  end


  step1 --> buildTime["packaged and build time, published to node registry"]
  buildTime --> step2
  nodeExec -->|"scaffolds"| step3
```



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
    components["Components<br/>- Premade, editable (e.g. accordion menu)<br/>- Consumes zorgo.js hooks<br/>- Reads Tailwind config and prop overrides<br/>- Never touches stores or the API directly"]
    pages["Pages<br/>- Compose components into full routes<br/>- e.g. menu page, payment page"]
  end

  api <-->|"live request / response"| stores
  stores --> hooks2
  hooks2 -->|"imported from the zorgo package"| components
  components --> pages
```



Branding is the one exception to this runtime path, brand tokens are baked into `globals.css` at build/deploy time, not
fetched by `stores` at runtime.

---

## 4. SEO Components

zorgo.js will expose `<ZorgoMetadata>` that will fill Zorgo websites with rich SEO information  
based on information pulled from project config.

**SEO Components (ship in** `@zorgo.js`**):**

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

*Note D: I'm sure that we can expose html that gets injected at project root, however, I'm interested in making SEO hooks*  
*where users can inject rich SEO information into custom components they make. How to do this, I'm not sure.*

---

# Package Maintenance

`@zorgo.js` (or the `zorgo` package name, check availability) must be publishable to
the npm registry for use by third-party restaurant web developers.

## Versioning

- Use `changesets` in the monorepo before public launch — a breaking component API change currently
hits all three restaurant sites simultaneously with no changelog. This is not acceptable for a
public package with third-party consumers.
- Semantic versioning: breaking prop changes = major, new components = minor, fixes = patch
- Ship a `CHANGELOG.d` and maintain it

## Documentation

- README with install + `npx zorgo init` quickstart
- Props reference for each exported component (auto-generated from TypeScript types via typedoc)
- Theming guide (how to use the token system, how `globals.css` works)

---

