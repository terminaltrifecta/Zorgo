export { menuImageUrl } from "@zorgo/universal/utils/menuUtils";
export type { BaseItemImage } from "@zorgo/universal/interfaces";

/**
 * The variant widths prebuild emits. The loader below and the encoder in
 * internal/itemImages.ts read the same list, so a requested width can never
 * snap to a rung that was never written.
 */
export const ITEM_IMAGE_WIDTHS = [384, 640, 1080] as const;

/** Public prefix menuImageUrl returns for a localized image. */
export const ITEM_IMAGE_PREFIX = "/images/items/";

/**
 * next/image custom loader (`images.loaderFile` in a scaffolded site's
 * next.config.ts). Prebuilt images get the nearest rung that covers the
 * requested width; everything else — a bucket URL for an image prebuild could
 * not localize, the logo, any site-authored asset — passes through untouched
 * and is simply served unoptimized.
 *
 * Sync and pure by contract: next/image calls it during render for every
 * srcset candidate.
 */
export default function itemImageLoader({
	src,
	width,
}: {
	src: string;
	width: number;
}): string {
	if (!src.startsWith(ITEM_IMAGE_PREFIX)) return src;
	const rung =
		ITEM_IMAGE_WIDTHS.find((candidate) => candidate >= width) ??
		ITEM_IMAGE_WIDTHS[ITEM_IMAGE_WIDTHS.length - 1];
	return `${src}-${rung}.avif`;
}

export { itemImageLoader };
