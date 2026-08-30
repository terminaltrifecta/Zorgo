export { menuImageUrl } from "@zorgo/universal/utils/menuUtils";
export type { BaseItemImage } from "@zorgo/universal/interfaces";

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
 * next/image custom loader (`images.loaderFile` in a scaffolded site's
 * next.config.ts).
 *
 * An extension-less path under `/images/` is prebuild's contract for "this has
 * a variant ladder" — it gets the nearest rung that covers the requested width.
 * That covers both menu item images (`/images/items/<key>`) and the site's own
 * photos (`/images/food`, encoded from `assets/images/food.JPG`).
 *
 * Everything else passes through untouched and is served as-is: a bucket URL
 * for an item prebuild could not localize, the prebuilt logo, a video poster —
 * anything that still carries a file extension.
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
