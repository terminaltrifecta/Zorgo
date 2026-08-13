// Prebuild-only: downloads each menu item image from the public bucket and emits
// a fixed AVIF width ladder into public/images/items/, stamping `local_key` onto
// the image record so the generated menu module points at the local variants.
// Runs in the site's cwd during scripts/prebuild.ts — never in the browser.
import { existsSync, mkdirSync } from "fs";
import { createRequire } from "module";
import path from "path";
import type { BaseItemImage } from "@zorgo/universal/interfaces";
import type { Menu } from "@zorgo/universal/utils/menuUtils";
import { menuImageUrl } from "@zorgo/universal/utils/menuUtils";
import { ITEM_IMAGE_PREFIX, ITEM_IMAGE_WIDTHS } from "../images";

/**
 * Encoder and loader share one width list — see images.ts. Changing it requires
 * regenerating every site's variants, or the loader requests a rung that was
 * never written.
 */
export { ITEM_IMAGE_WIDTHS };

/**
 * AVIF only: a custom next/image loader returns a single URL and so cannot do
 * Accept-header format negotiation. AVIF is the smaller of the two and is
 * universally supported in current browsers; anything older falls back to the
 * bucket URL only when the whole download failed, not per-format.
 */
const AVIF_QUALITY = 60;

/**
 * sharp is pinned in the site's package.json, not this package's, so a bare
 * `import("sharp")` resolves from wherever this bundle happens to live and fails
 * under pnpm's isolated linker. Resolve it from the site root instead — the same
 * thing Next does for its own optimizer.
 */
function loadSharp(root: string): typeof import("sharp").default {
	// require, not import(): a computed dynamic import is a module graph edge
	// bundlers try to follow, and the site's api/zorgo-token route imports this
	// bundle for fetchSiteToken — Turbopack then fails the route on a `sharp` it
	// has no reason to resolve. A createRequire call is opaque to them, and this
	// line only ever runs in Node during prebuild.
	for (const from of [root, process.cwd()]) {
		try {
			return createRequire(path.join(from, "package.json"))("sharp");
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code !== "MODULE_NOT_FOUND") throw err;
		}
	}
	throw new Error(
		`sharp is not installed under ${root}. It is pinned in every scaffolded site's package.json — run an install there.`,
	);
}

/**
 * Storage path -> a filesystem-safe key that changes whenever the underlying
 * object does. Upload keys are timestamped, so a re-upload yields a new key and
 * can never collide with the previous image's cached variants.
 */
export function itemImageLocalKey(image: BaseItemImage): string | null {
	const storagePath = image.processed_path ?? image.raw_path;
	if (!storagePath) return null;
	return storagePath
		.replace(/\.[^./]+$/, "")
		.replace(/[^a-zA-Z0-9_]+/g, "-")
		.replace(/^-|-$/g, "");
}

/** Absolute path of one variant file. */
export function itemImageVariantPath(root: string, key: string, width: number): string {
	return path.join(root, "public", ITEM_IMAGE_PREFIX, `${key}-${width}.avif`);
}

/**
 * Downloads one image and writes its ladder. Returns the key on success, or
 * null on any failure — the caller leaves `local_key` unset and the render
 * falls back to the bucket URL, so a dead image never fails the build.
 *
 * Variants already on disk are kept: keys are content-addressed by upload
 * timestamp, so an existing file is always the right file.
 */
export async function materializeItemImage(
	image: BaseItemImage,
	root: string,
): Promise<string | null> {
	const key = itemImageLocalKey(image);
	if (!key) return null;

	const targets = ITEM_IMAGE_WIDTHS.map((width) => ({
		width,
		file: itemImageVariantPath(root, key, width),
	}));
	if (targets.every(({ file }) => existsSync(file))) return key;

	const url = menuImageUrl(image, true);
	if (!url) return null;

	try {
		const res = await fetch(url);
		if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
		const source = Buffer.from(await res.arrayBuffer());

		const sharp = loadSharp(root);
		mkdirSync(path.dirname(targets[0]!.file), { recursive: true });
		for (const { width, file } of targets) {
			// withoutEnlargement: a source narrower than a rung is written at its
			// own width, so that rung's srcset descriptor overstates it slightly.
			// The browser then picks a wider candidate than it needs — wasteful in
			// bytes only when someone uploads a tiny image.
			await sharp(source)
				.resize({ width, withoutEnlargement: true })
				.avif({ quality: AVIF_QUALITY })
				.toFile(file);
		}
		return key;
	} catch (err) {
		console.error(`prebuild: image ${image.image_id} (${url}) failed:`, err);
		return null;
	}
}

/**
 * Stamps `local_key` onto every image in the menu, in place, so writeMenuModule
 * serializes it. Mutates rather than copies because the menu is a passthrough
 * of unknown API columns — rebuilding it would mean re-describing that shape.
 */
export async function stampItemImages(menu: Menu, root: string): Promise<void> {
	const images = menu.items.flatMap((item) => item.images ?? []);
	for (const image of images) {
		image.local_key = await materializeItemImage(image, root);
	}
	const stamped = images.filter((image) => image.local_key).length;
	if (images.length) {
		console.log(`prebuild: ${stamped}/${images.length} item images localized`);
	}
}
