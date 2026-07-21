# Zorgo site

A Next.js storefront scaffolded from `@zorgo/next`, deployed to Cloudflare Workers
via OpenNext.

## Local development

```bash
pnpm dev                # prebuild + next dev
pnpm build              # prebuild + next build
pnpm preview            # prebuild + wrangler dev (runs the OpenNext build hook)
pnpm cloudflare:deploy  # prebuild + wrangler deploy (build + upload from your machine)
```

## Generated files (do NOT commit)

`prebuild` (`scripts/prebuild.ts` → `@zorgo/next/server#runPrebuild`) regenerates
these from `.env` on every build, so they are gitignored:

- `wrangler.toml` — Worker config (name, vars, routes) derived from `.env`
- `lib/generated/` — menu data, JSON-LD, branding pulled from the Zorgo API

Because `wrangler.toml` is itself generated, **prebuild must run before
`wrangler deploy`**. The generated `wrangler.toml` contains a `[build]` hook that
runs the OpenNext bundling as part of `wrangler deploy` — so the deploy command
stays a plain `wrangler deploy`, but prebuild still has to produce the config +
data first.

## Cloudflare deployment (auto-deploy on commit)

`wrangler.toml` cannot express the git connection or path filtering — those are
**Workers Builds project settings**, configured once per site in the Cloudflare
dashboard (Workers & Pages → this Worker → Settings → Builds):

| Setting | Value |
| --- | --- |
| **Git repository** | Connect the repo, watch your production branch |
| **Root directory** | `apps/sites/<this-site>` (the folder containing this README) |
| **Build command** | `pnpm install && pnpm prebuild` — generates `wrangler.toml` + `lib/generated` |
| **Deploy command** | `npx wrangler deploy` — runs the `[build]` hook (OpenNext), then uploads |
| **Build watch paths** | `apps/sites/<this-site>/*` — so only commits inside this site's folder trigger a redeploy |

### Build environment variables

`.env` is gitignored, so the Cloudflare build won't see it. Set these as
**Build → Variables and Secrets** in the same settings page (mark `ZORGO_SITE_SECRET`
as a secret):

- `ZORGO_PROJECT_NAME` — the Worker name (must match the deployed Worker)
- `ZORGO_SITE_SECRET` — token used to fetch menu/branding from the Zorgo API
- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_BASE_URL`
- `NEXT_PUBLIC_API_BASE_URL`
- `NEXT_PUBLIC_SUPABASE_URL`

With that in place, every push touching this site's folder runs
prebuild → OpenNext build → deploy automatically.
