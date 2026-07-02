# Feedback: website-core-v2.md (`zorgo.js` plan)

> Review of `docs/website-core-v2.md` against the live codebase (website-core, zestia's
> deploy setup, shared stores, `fetchSiteToken.ts`) and current external facts
> (Cloudflare platform direction, npm registry, Tailwind v4, Next.js App Router).
> Verdict: directionally solid — the two-lifecycle split in section 3 is the right
> mental model — but one stale platform assumption, several internal contradictions,
> and a few load-bearing gaps.

---

## Factual errors & contradictions

### 1. Cloudflare Pages is the wrong target — and contradicts our own deploys

Section 1 asks for an API token with "Pages Write scope," but Cloudflare deprecated
`next-on-pages` and, as of late 2025, officially recommends deploying Next.js via the
OpenNext adapter to **Workers**. Our own sites already do this — zestia's deploy script
is `opennextjs-cloudflare build && wrangler deploy` with a `wrangler.toml` and
`open-next.config.ts`. The CLI should scaffold exactly what zestia has (OpenNext +
wrangler) and request a Workers-scoped token.

This also changes the DNS story: custom domains attach to the Worker via wrangler
config/API, which only works if the customer's domain is on Cloudflare — the doc should
state that assumption instead of the vague "DNS records" prompt.

#### Dev thoughts: correct the document to deploy via Workers.

### 2. `@zorgo.js` is not a valid npm package name

npm scopes require `@scope/name`; a bare `@zorgo.js` can't exist. Valid options:
`zorgo`, `zorgo.js` (dots are legal unscoped, cf. `discord.js`), or `@zorgo/js`.
Registry check (2026-07-02): `**zorgo`, `zorgo.js`, `zorgojs`, and `create-zorgo` are
all unclaimed** (404s). Register `zorgo` and the `@zorgo` org now — it's free and
prevents squatting before launch.

#### Dev thoughts: claim @zorgo on node registry

### 3. Note C is internally contradictory as written

It wants (a) brand changes visible without rebuild, (b) no runtime token/asset
fetching, and (c) tokens baked into `globals.css` at build time. All three can't hold.
Two clean resolutions:

- **Rebuild-on-change:** a Cloudflare deploy hook fired when the `FranchiseBranding`
row updates. Simple, keeps tokens fully baked; brand changes are rare, so a 2-minute
rebuild is fine. (Lazier; probably the right first choice.)
- **Edge CSS:** serve a tiny `/brand.css` of custom properties from the edge (long  
cache, purge on row update). The app never fetches tokens in JS — it's just a  
stylesheet link — so this arguably satisfies both notes. Logo is the same trick: a  
stable URL that redirects to the current bucket object.

#### Dev thoughts: Rebuild-on-Change

### 4. `font_weight: string; // in px` is a unit error

Font weight is unitless 100–900 — it should be `font_weight: number`, plus (if
anything) a base `font_size`. Also `updated_ata` is a typo; the live interface in
`packages/zorgo/universal/interfaces.ts:17` has it spelled correctly.

#### Dev thoughts: correct typos and incorrect units

### 5. Note B doesn't need a runtime colors library

Contrast-derived foreground colors only change when the brand colors change — so derive
them in the same pipeline that writes `globals.css` (compute `--primary-foreground`
etc. from the DB row at token-generation time). Zero client JS shipped; the
`@theme inline` block in the doc already references `--primary-foreground`, so this
closes the loop.

#### Dev thoughts: from what I understand, colors library helps derive a text color that is easy to read on a given background. Constant-derived foreground colors would work assuming text only sits on top of one of the three colors, however, in the case that gradients or alpha is used, colors may be necessary to ensure text never looks bad.

### 6. The SEO section contradicts the runtime diagram

Section 3b routes all menu data through client-side stores, but `<MenuSchema>`,  
`<RestaurantSchema>`, and "menu items in rich results" require the menu to be  
**server-rendered** — crawlers and AI recommenders need the HTML/JSON-LD in the initial  
response. The doc needs a line saying menu and franchise data are fetched server-side  
(RSC with ISR) for rendering and SEO, then hydrated into stores for interactivity.  
Related: `app/sitemap.ts` enumerating menu-item routes (zestia already has  
`menu/[slug]`) also requires build/server-time menu access.

#### Dev thoughts: SEO information should be Server-side rendered. Maybe franchise information from the  
zorgo-website-secret can be pulled at build-time. Should be done via a dedicated endpoint, /build-SEO  
that calls other internal routes, such as /fetch/menu and pushes information to worker at build time.

### 7. "SEO hooks" (Note D) is a category error — the answer is server helpers, not hooks

Hooks run client-side; SEO must exist in server output. The idiomatic Next.js App
Router mechanism is the `generateMetadata` export, not a `<ZorgoMetadata>` component
(React 19 can hoist `<title>` from components, but streaming and client boundaries make
it unreliable for crawlers). Ship functions: `zorgoMetadata()` returning a Next
`Metadata` object, and `buildMenuItemJsonLd(item)` etc. that devs render into their own
server components — that directly answers Note D.

#### Dev thoughts: incorporate a function or config file in the project where all possible SEO data can be filled out,  
insert zorgoMetadata().breadcrumbs() or zorgoMetadata().menu() where relevant, such as the menu page. Will need to iterate this idea.

### 8. Small ones

- `CHANGELOG.d` → `CHANGELOG.md`.
- Section 3a's generated files list `tailwind.config.ts`, but the doc targets Tailwind
v4, which is CSS-first — there's typically no config file, just `@theme` in
`globals.css`. The existing sites are on v3 with config files; the doc should
acknowledge that migration.
- The "synthesizes: … A/B testing architecture" header line references content that  
appears nowhere in the doc — cut the claim or add the section.

#### Dev thoughts: rename CHANGELOG.d, include example in document. Include example of all files referenced in the  
document. What benefits does upgrading to css v4 bring? Remove A/B architecture; fragment from old plan.

---

## Holes — things that should be there and aren't

### Security model for `zorgo_site_secret`

The CLI prompts for it, but the doc never says where it lands. The live code
(`fetchSiteToken.ts`) reads it from `process.env.ZORGO_SITE_SECRET` server-side and
exchanges it for a 4h token — good. The doc must specify: scaffold writes it to
`.dev.vars` + `wrangler secret put` (never `NEXT_PUBLIC_`*), adds it to `.gitignore`,
and there's a rotation/revocation path when a third-party dev leaks one. Same for the
Cloudflare API token: use it during init, never persist it to disk.

There's also no runtime auth story at all — how does browser code on a third-party
domain talk to `api.zorgo.ai`? Per-franchise origin allowlist + the site token is
presumably the answer; write it down.

#### Dev thoughts: 

#### should land in process.env.ZORGO_SITE_SECRET. docs should specify this.  
runtime auth is handled internally; secret hashes are compared with the server and ingrain information for allowed domains. generation and exposure to 3rd party devs will be expanded upon later.

### Telemetry needs a consent line and an event schema

"Push as much relevant web telemetry as possible" is both a GDPR/CCPA problem and an
unspecifiable requirement. website-core already has `CookieConsent.tsx` and
`useTracking` — the doc should say telemetry is consent-gated and enumerate the actual
events (page view, menu view, add-to-cart, checkout steps, order placed) rather than
"as much as possible."

#### Dev thoughts: well obviously require consent to collect tracking and telemetry. maybe generate some basic TOS if tracking and/or cookies gets used. generated TOS should include consent for ordering like three current tenant websites

### Payments are hand-waved

"Starter components (menu, payment form)" implies Stripe (already a peer dep), but a
scaffolded site needs Stripe keys, the server API routes (zestia has
`app/api/zorgo/`), and webhook handling. Either the scaffold includes those routes or
payments proxy through `api.zorgo.ai`; the doc must pick.

#### Dev thoughts: proxy stripe API key maybe? undecided.

### Update story for scaffolded code

Pinned versions make init reliable, but the doc never distinguishes the two update
paths: library code (hooks, stores) updates via `npm update zorgo`; copied-in starter
components are shadcn-style — they **never** get updates. That's a fine trade-off but
must be stated, along with whether the three existing internal restaurant sites migrate
onto the scaffolded shape (dogfooding them as the first consumers is the obvious
validation plan, and it's unmentioned).

#### Dev thoughts: pinned versions will be updated when the zorgo package updates. probably through breaking change versions. three current websites will slowly use provided hooks from package for consistency with other public projects.

### CLI robustness

Single-flow provisioning needs: a non-interactive mode (flags/env for every prompt, for
CI), idempotency on rerun, and defined behavior on partial failure (Cloudflare project
created but DNS failed — resume, don't duplicate). The header cites "open source CLI
patterns" but none made it into the doc. Also missing: a CI smoke test that runs
`zorgo init` → `next build` on every release — scaffolders classically rot when a Next
minor ships.

#### Dev thoughts: add non-interactive mode, add smoke test for every release? idk

### Mechanism for "hiding internals"

The stated objective is right; the mechanism is the package.json `exports` map (only
expose `.` and `./cli`, no subpath to stores). website-core's `publishConfig` already
does a version of this — name it in the doc so it's a requirement, not a hope.

#### Dev thoughts: name it in the doc

---

## Bottom line

Nothing here invalidates the plan. The biggest structural fix is #6 (server-side data
for SEO); the biggest external fact is #1 (Workers, not Pages).

**Sources:**
[Cloudflare Workers Next.js guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) ·
[OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare) ·
[next-on-pages deprecation](https://github.com/cloudflare/next-on-pages) ·
[Cloudflare blog: OpenNext adapter](https://blog.cloudflare.com/deploying-nextjs-apps-to-cloudflare-workers-with-the-opennext-adapter/)