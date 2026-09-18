import type { BaseItemImage, MenuItem } from "@zorgo/universal/interfaces";
export type { BaseItemImage };

/**
 * `local_key` is a prebuild-only, filesystem-side-effecting stamp (see
 * internal/images.ts) — it never exists on a `base_item_images` row itself, so
 * any image fetched live (MenuStore's `refreshLocalMenu`, straight from
 * Supabase) can never carry one, even though prebuild already wrote that exact
 * item's AVIF ladder to disk. Seeded once from the prebuilt `Menu` passed to
 * `useHydrateMenu` (see hooks.ts) so `menuImageUrl` can still resolve a live
 * item's image by `image_id` after the store swaps away from the seed.
 */
const localKeysByImageId = new Map<number, string>();

export function seedLocalImageKeys(items: MenuItem[]): void {
	for (const item of items) {
		for (const image of item.images ?? []) {
			if (image.local_key) localKeysByImageId.set(image.image_id, image.local_key);
		}
	}
}

/**
 * The variant widths prebuild emits, for menu item images and site-authored
 * photos alike. The loader below and the encoder in internal/images.ts read the
 * same list, so a requested width can never snap to a rung that was never
 * written. 1920 is the top rung because a full-bleed hero on a retina laptop
 * asks for it; `withoutEnlargement` means a smaller source just stops early.
 */
export const IMAGE_WIDTHS = [384, 640, 1080, 1920] as const;

/** @deprecated The ladder is no longer item-only — use {@link IMAGE_WIDTHS}. */
export const ITEM_IMAGE_WIDTHS = IMAGE_WIDTHS;

/** Public prefix for everything prebuild encodes. */
export const IMAGE_PREFIX = "/images/";

/** Public prefix menuImageUrl returns for a localized item image. */
export const ITEM_IMAGE_PREFIX = "/images/items/";

/**
 * The only menu-item image URL zorgo/next ever hands to a browser or a
 * crawler: the local AVIF ladder prebuild already wrote. An item prebuild
 * could not localize (no `local_key` — see internal/images.ts) renders no
 * image at all, on every consumer of this function.
 *
 * This deliberately shadows `@zorgo/universal`'s `menuImageUrl`, which falls
 * back to the raw bucket object — the right choice for a caller with no
 * build-time step (native apps, the dashboard, prebuild's own fetch of the
 * source to encode), and the wrong one here: that object is a full-resolution,
 * unbounded-size original never meant for public serving, and one crawl of it
 * (an OG/Twitter image tag, previously) is enough to blow through a Supabase
 * egress quota. A site importing this from `@zorgo/next` gets the fix simply
 * by bumping the package and redeploying — no site-side code change needed.
 *
 * `image.local_key` is trusted first (always present on the prebuilt import a
 * server component reads); `localKeysByImageId` covers a live-fetched image of
 * the same `image_id` that boot's Supabase refresh could never stamp itself.
 * Still never falls back to the raw bucket object — an image prebuild never
 * saw (uploaded after the last deploy) stays un-renderable until the next one.
 */
export function menuImageUrl(image?: BaseItemImage | null): string | null {
	const localKey = image?.local_key ?? (image ? localKeysByImageId.get(image.image_id) : undefined);
	if (!localKey) return null;
	return `${ITEM_IMAGE_PREFIX}${localKey}`;
}

/**
 * next/image custom loader (`images.loaderFile` in a scaffolded site's
 * next.config.ts).
 *
 * An extension-less path under `/images/` is prebuild's contract for "this has
 * a variant ladder" — it gets the nearest rung that covers the requested width.
 * That covers both menu item images (`/images/items/<key>`) and the site's own
 * photos (`/images/food`, encoded from `assets/images/food.JPG`).
 *
 * Everything else passes through untouched and is served as-is: the prebuilt
 * logo, a video poster — anything that still carries a file extension.
 *
 * Sync and pure by contract: next/image calls it during render for every srcset
 * candidate.
 */
export default function imageLoader({
	src,
	width,
}: {
	src: string;
	width: number;
}): string {
	if (!src.startsWith(IMAGE_PREFIX) || /\.[a-z0-9]+$/i.test(src)) return src;
	const rung =
		IMAGE_WIDTHS.find((candidate) => candidate >= width) ??
		IMAGE_WIDTHS[IMAGE_WIDTHS.length - 1];
	return `${src}-${rung}.avif`;
}

export { imageLoader, imageLoader as itemImageLoader };
