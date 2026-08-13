# Menu Item Images

Status: **work order steps 1–9 implemented.** Last updated 2026-08-12.

The hero renders as a real `next/image` in `@zorgo/next/item-page`, served from
the prebuilt AVIF ladder in `public/images/items/`.

**Amendment to the round-2 rendering decision: the ladder is AVIF only, not
AVIF + WebP.** Format negotiation normally happens in Next's optimizer off the
`Accept` header; a custom loader returns a single URL during render and cannot
branch on request headers, and `next/image` emits no `<picture>`/`<source
type>`. Two formats were therefore unreachable — AVIF wins on size and is
universally supported in current browsers. An image prebuild could not localize
still falls back to the bucket URL, rendered `unoptimized`.

`images.deviceSizes` must mirror `ITEM_IMAGE_WIDTHS`. Next's default ladder
advertises widths up to 3840w; with a custom loader every one of those resolves
to the 1080 file, so the browser is told it is getting a 3840-wide image and
picks it over a smaller honest candidate.

Goal: upload an image against a `base_item_id` without going through the ML
processing pipeline, carry it through the prebuilt menu payload, and render it
as an optimized image on the scaffolded `@zorgo/next` sites.

---

## Current state (verified 2026-08-08 against prod `dhnpoxorllfdobwftkyb`)

| Piece | Where | State |
|---|---|---|
| Bucket | `product-images` | **public**, 51 objects |
| Key convention | `base_items/{base_item_id}/processed.png` (+ `unprocessed.png`) | in use |
| DB pointer | `base_items.image_path` (text, nullable) | 14 rows populated, **all franchise 11** |
| Public URL | `{SUPABASE_URL}/storage/v1/object/public/product-images/{image_path}` | verified 200 |
| Upload | `POST /item-image/:baseItemId` → stages to `product-images/staging/{uuid}` → pgboss `IMAGE_PROCESSING` | works, always processes |
| Worker | `background_workers/src/workers/imageProcessingWorker.ts` | calls ML API, then `setBaseItemImagePath` |
| Menu payload | `getBaseItems` does `select("*")` → spread in `buildMenu` | `image_path` already reaches the client |
| Prebuild | `MenuSchema` uses `z.array(z.unknown())` — pure passthrough | `image_path` **already lands in `lib/generated/menu.ts`** |

### Already working — no change needed

`image_path` reaches the prebuilt menu module today. The reason it looks broken
is that the only franchise with images (11) is not one of the scaffolded sites;
`almasgoof`'s generated menu is `{"items":[]}` because that franchise has no
menu items at all.

### Known defects to fix as part of this work

1. **Broken URLs (live now).** Two call sites omit the bucket segment and
   return HTTP 400:
   - `packages/website-core/src/components/itemCustomizationView/itemMetadata.ts:24,43` (OG images)
   - `packages/website-core/src/components/cart/CartItemCard.tsx:66` (cart thumbnails)
2. ~~**`MenuStore.uploadMenuImage` (`MenuStore.ts:591`) is dead code.**~~
   **This was wrong — do not delete it.** It is live: onboarding calls it at
   `apps/zorgo_site/app/onboarding/components/onbarding-sections/menu.tsx:28`.
   Despite the name it has nothing to do with item images — it uploads the
   restaurant's *menu document* (the photo/PDF an operator hands us during
   onboarding) to the `menu-images` bucket. Different feature, unfortunate name.
   `getItemImageUrl` is the only `MenuStore` method this work removes.
3. **`getItemImageUrl` is store-bound** (`MenuStore.ts:581`), so it returns
   `null` during SSG. The items/categories fallback in `menu/page.tsx:16` has no
   image equivalent → no image in static HTML. The URL is a pure string concat
   off a public bucket and needs no store.
4. **IDOR in `POST /item-image/:baseItemId`.** The route never checks the
   `baseItemId` belongs to `c.get("auth").franchiseIds`, unlike
   `franchise-info.ts`'s `authorizedFranchiseId(c)`. Any authenticated franchise
   can overwrite another franchise's item image.
5. **`storage.objects` has no INSERT policies** — all writes are service-role
   from the backend. A browser-direct upload would need a new policy; the
   backend-endpoint approach does not.

### Blast radius of changing the image contract (verified by grep)

- `packages/website-core/src`: `useMenu.ts`, `GridMenu`-equivalents, `RecommendationCard`, `ItemCustomizationView`, `CartItemCard`, `itemMetadata`
- `packages/next/src`: `GridMenu.tsx:108`
- `packages/zorgo/universal`: `MenuStore`, `hooks.ts:239`, `menuSlugs.ts:97`
- `apps/zorgo_site`: `menu/components/itemModal.tsx` (dashboard upload + signed-URL preview)
- `apps/zorgo_backend`: `main_service/lib/utils.ts`, `background_workers/src/lib/baseItemImage.ts`
- **POS, kiosk, KDS: zero references.** Not affected.

---

## Decisions taken

1. **Upload via backend endpoint** (not browser-direct). Reuses existing auth,
   avoids a new storage RLS policy.
2. **Multiple images per item, future-proofed now**, single image used in
   practice for this iteration.
3. **AccordionMenu stays image-free** (compact view by design). The image
   appears on the item customization view at `/menu/[slug]`.
4. **All existing item-image references are replaced** by this implementation.

---

## Design

### Data model — new table `base_item_images`

`base_items.image_path` cannot express multiple images, aliases, or ordering.
Replace it.

```sql
create table public.base_item_images (
  image_id       bigint generated always as identity primary key,
  base_item_id   integer not null references public.base_items(base_item_id) on delete cascade,
  alias          text    not null,          -- user-facing, e.g. "Cinco de mayo taco platter"
  raw_path       text,                      -- base_items/{id}/raw/{key}.png
  processed_path text,                      -- base_items/{id}/processed/{key}.png
  sort_index     smallint not null default 0,
  created_at     timestamptz not null default now(),
  constraint has_an_image check (raw_path is not null or processed_path is not null)
);
create index on public.base_item_images (base_item_id, sort_index);
```

- **`sort_index` is not unique** — reordering with a unique constraint needs
  temp values for no benefit. Read order is `order by sort_index, image_id`.
- **Render rule: `processed_path ?? raw_path`.** This *is* the bypass. A raw
  upload renders immediately; if the ML pipeline later fills `processed_path`,
  the same row silently upgrades. No branching at any call site.
- Both paths nullable so a raw-only upload and a legacy processed-only backfill
  both fit one row.

### Storage keys

Bucket stays `product-images` (already public, already `base_items/{id}/…`).

```
base_items/{base_item_id}/raw/{YYYYMMDDHHMMSS}-{slug(alias)}.png
base_items/{base_item_id}/processed/{YYYYMMDDHHMMSS}-{slug(alias)}.png
```

The timestamp key is shared between a raw image and its processed counterpart
so the pair is greppable. Use the existing `menuItemNameToSlug`
(`packages/zorgo/universal/utils/menuSlugs.ts:23`) for `slug(alias)` — do not
write a second slugifier.

### Backfill + retirement of `image_path`

One migration: create the table, backfill the 14 rows
(`alias` = item name, `processed_path` = existing `image_path`, `raw_path` =
`base_items/{id}/unprocessed.png` where that object exists, `sort_index` = 0),
then drop `base_items.image_path` **after** every reader is updated. See open
question 3 on whether the drop lands in the same migration.

### Payload

- Add `BaseItemImage` to `packages/zorgo/universal/interfaces.ts`; add
  `images?: BaseItemImage[]` to `BaseItem` and `MenuItem`. Remove `image_path`
  from both.
- `getBaseItems` (`menuUtils.ts:458`) gains a second query against
  `base_item_images` for the fetched base item ids, attached sorted.
- Everything downstream is free: `fetchMenu` → `/franchise-info/menu/:id` →
  `z.unknown()` passthrough → `lib/generated/menu.ts`.

### URL construction

One pure util in `menuUtils.ts` (existing category file — do not create a new
one):

```ts
export function menuImageUrl(image: BaseItemImage): string
```

Returns `{NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/{processed_path ?? raw_path}`.

Callable at SSG, in the browser, and on the server — no store, no client, no
auth. Then delete `MenuStore.getItemImageUrl` (but **not** `uploadMenuImage` —
see defect 2) and repoint the six render sites plus `itemMetadata.ts` (which
fixes defect 1).

It takes a second `absolute` flag: OG tags and any non-prebuilt surface need the
bucket URL even when a `local_key` exists, because a relative path is meaningless
to a crawler.

Re-exported to scaffolded sites as `@zorgo/next/images` — its own tsup entry, for
the same reason `slugs` and `seo` are: so it never picks up the `index` bundle's
`"use client"` banner and can be called from a Server Component.

### Backend endpoint

The stored key's extension is derived from the request's content type, never the
uploaded filename — `EXT_BY_TYPE` in `item-image.ts` is also the source of
`ALLOWED_TYPES`, so the two can't drift. Bytes are *not* transcoded (no `sharp`
in `main_service`); this only guarantees the key agrees with the content.

Both routes take an optional `imageId`. The processing job payload carries it
through to the worker so a result lands on the row it belongs to. Without it the
worker can only fall back to the item's *first* image, which silently clobbers
the wrong row as soon as an item has more than one.

`POST /item-image/:baseItemId/raw` — multipart `file` + `alias`.
Service-role upload to the `raw/` key, insert the `base_item_images` row,
return it. **No pgboss enqueue.** Existing `POST /item-image/:baseItemId`
keeps working and is updated to write a `base_item_images` row instead of
`base_items.image_path`. Auth on these routes is **out of scope** — see decision
6. Defect 4 is being fixed on another branch; do not touch it here.

### Rendering

The page body itself moved into the package as `@zorgo/next/item-page`
(`ItemCustomizationView` + `menuItemMetadata` + `menuItemStaticParams`), so a
package bump updates every scaffolded site instead of each site carrying a
frozen scaffold copy. It is its own tsup entry with no `"use client"` banner;
the interactive half is `ItemCustomizationClient` in the components bundle,
imported through the published `@zorgo/next/components` subpath so the client
boundary survives bundling. Sites scan it for Tailwind classes with a second
`@source` line.

`/menu/[slug]/page.tsx` is already a server component with
`generateStaticParams` and `dynamicParams = false`, and `item` is available
server-side from the prebuilt menu. The hero image renders there as a real
`next/image` — outside the client `ItemCustomizationForm` — so it is in the
static HTML. `GridMenu`'s `<img>` is replaced the same way.

Image optimization strategy: **see open question 1 — this is the one blocking
decision.**

---

## Decisions taken (round 2 — 2026-08-08)

All open questions below are **resolved**. Kept for the reasoning; the answers
are here.

1. **Optimization: option B — prebuild + `sharp`.** Maximum weight on the
   prebuild step, no recurring Cloudflare transformation bills. `/cdn-cgi/image`
   is rejected.
2. **Images may go stale until the next rebuild.** Accepted consequence of (1).
3. **Drop `base_items.image_path` in the same migration.** Backend + packages
   deploy together.
4. **`alias` defaults to the base item's `name`** when the upload omits it.
5. **`zorgo_site/itemModal.tsx` switches to the new util** (drops the pointless
   `createSignedUrl` against a public bucket).
6. **Authorization is out of scope.** The IDOR noted in defect 4 is being fixed
   on a separate branch that will merge in. Do **not** add franchise checks to
   `/item-image/*` here — leave those routes' auth exactly as-is to avoid a
   conflict.
7. **Resolution order: prebuilt static asset first, bucket second.**

### How (7) works — resolved at prebuild, not at runtime

A render-time existence probe is impossible: the util is synchronous and runs in
the browser, so it cannot stat a file. It does not need to. **Prebuild already
knows which images it successfully downloaded**, so the fallback is decided at
build time and baked into the payload:

- Prebuild downloads each item image, emits variants, and writes a
  `local_key` onto that image's record in `lib/generated/menu.ts`.
- Download or encode failed → `local_key` stays `null`.
- `menuImageUrl` becomes a pure `local_key ? localPath : bucketUrl` — no
  probing, no async, no waterfall.

Consequence: in `zorgo_site` (dashboard) and any native surface there is no
prebuild, so `local_key` is always null and the util always resolves to the
bucket. That is correct and needs no environment branching — the fallback is
data-driven, not environment-driven.

### Rendering refinement — `next/image` with a prebuilt-variant loader

`unoptimized: true` would disable `srcset` generation, and re-running
already-optimized files through a runtime optimizer defeats the point of (1).
Instead:

- Prebuild emits a fixed width ladder per image (**384 / 640 / 1080**, AVIF +
  WebP) into `public/images/items/{local_key}-{width}.{ext}`.
- `next.config.ts` sets `images: { loader: "custom", loaderFile: "./image-loader.ts" }`.
- The loader snaps the requested width to the nearest rung and returns the local
  path. For records with no `local_key` it passes the absolute Supabase URL
  through unchanged (that one case is unoptimized — rare, and the only
  degradation).

This keeps real `next/image` semantics — lazy loading, explicit width/height so
no CLS, a genuine `srcset` — while every byte of image work happens at prebuild
and nothing hits a Cloudflare transformation meter.

Two follow-ons for the work order:
- Add `public/images/items/` to the scaffold's `gitignore` template — it is
  generated output, like `lib/generated/`.
- `image-loader.ts` is a new scaffold template file, and existing sites
  (`almasgoof`, `maverickpizza`) need it plus the `next.config.ts` change on
  their next `@zorgo/next` bump.

---

## Open questions

### 1. Image optimization strategy (blocking)

Cloudflare Images is **not** configured: `defineCloudflareConfig({})` is empty
and there is no `images` binding in the generated `wrangler.toml`. Two viable
paths:

**A. Custom loader → `/cdn-cgi/image/`** (recommended)
`next.config.ts` gets `images: { loader: "custom", loaderFile: "./image-loader.ts" }`;
the loader returns `/cdn-cgi/image/width=…,quality=…,format=auto/{absolute supabase url}`.
Runs at the Cloudflare edge, **cached at the CDN**, zero worker CPU.
Requires Image Transformations enabled on the zone and the Supabase host
allowlisted as a source origin in the dashboard. Needs a dev fallback in the
loader (no `/cdn-cgi` locally). Costs per unique transformation.

**B. Prebuild + `sharp` into `public/`**
`sharp` is already a dependency of every scaffolded site. Prebuild downloads
each item image and emits sized AVIF/WebP variants into `public/images/items/`;
pages reference local paths. Fully static, served from the `[assets]` binding —
zero worker CPU, zero transformation billing, no origin allowlisting, works in
dev. Cost: larger deploy artifact, images refresh only on rebuild.

**Rejected — C. `IMAGES` binding.** Documented in 2026 to burn worker CPU and
bill every request as a unique transformation because results are not cached
([opennextjs-cloudflare#1125](https://github.com/opennextjs/opennextjs-cloudflare/issues/1125)).

Given the menu is already fully prebuilt and every item page is pre-rendered, B
fits the existing architecture better and costs nothing at runtime. A is the
better fit if images must be able to change without a redeploy.

### 2. Does image freshness require a redeploy?

Directly decides Q1. If a franchise uploading an image in the dashboard must see
it live on the ordering site without a rebuild, option B is out.

### 3. Drop `base_items.image_path` in the same migration, or leave it dangling?

Blast radius is verified small and POS/kiosk/KDS are unaffected, so a single
migration is feasible. Dropping in one go avoids a dual source of truth (the
exact drift `CLAUDE.md` warns about); leaving it is safer against an
unmigrated deploy. Recommendation: drop it in the same migration, deploy
backend + packages together.

### 4. Alias on the raw-upload endpoint — required or defaulted?

The dashboard that collects the user-facing name is explicitly out of scope for
this iteration, so the first callers will not send one. Default to the base
item's `name` when omitted, or reject without it?

### 5. `zorgo_site` dashboard preview (`itemModal.tsx:598`)

It calls `createSignedUrl` against `product-images`, which is a public bucket —
signing is unnecessary. Switch it to `menuImageUrl` while updating it, or leave
it alone? It is the one in-scope reader that is not on an ordering site.

---

## Work order — approved, ready to implement

1. Migration: create `base_item_images`, backfill the 14 rows, drop
   `base_items.image_path`.
2. `interfaces.ts`: add `BaseItemImage`, add `images?: BaseItemImage[]` to
   `BaseItem`/`MenuItem`, remove `image_path` from both.
3. `menuUtils.ts`: fetch images in `getBaseItems`; add the pure `menuImageUrl`.
4. `MenuStore`: delete `getItemImageUrl` + `uploadMenuImage`.
5. Backend: `POST /item-image/:baseItemId/raw` (alias defaults to base item
   `name`, no pgboss enqueue); worker + `baseItemImage.ts` write to the new
   table. **No auth changes — see decision 6.**
6. Repoint readers: `GridMenu`, `ItemCustomizationView`, `CartItemCard`,
   `RecommendationCard`, `itemMetadata`, `useMenu`, `hooks.ts`, `itemModal`.
   This closes defect 1 (the live 400s).
7. ✅ Prebuild: `internal/itemImages.ts` — download + `sharp` AVIF ladder into
   `public/images/items/`, `local_key` stamped in `menu()` before
   `writeMenuModule`. Variants already on disk are reused (keys are timestamped,
   so an existing file is always the right file); any failure leaves `local_key`
   null and the build continues.
8. ✅ Scaffold: `image-loader.ts` (re-exports the package's loader so the ladder
   can change on a bump), `next.config.ts` custom loader + `deviceSizes`,
   `gitignore` entry; `next/image` in `@zorgo/next/item-page` and `GridMenu`.
9. ✅ Verified on maverickpizza: `local_key` in `lib/generated/menu.ts`, three
   AVIF variants on disk (18/41/84 KB), and
   `srcset="…-384.avif 384w, …-640.avif 640w, …-1080.avif 1080w"` in the served
   HTML.

`sharp` is resolved with `createRequire` from the site root, not by bare
specifier: it is pinned in the scaffold's `package.json`, not this package's, so
under pnpm's isolated linker a bare `import("sharp")` resolves relative to
`@zorgo/next` and fails.

Step 1 must land before 2–6 compile. Steps 7–8 are independent of 5 and can run
in parallel with the backend work.
