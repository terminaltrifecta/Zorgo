// Prebuild-only image encoding. Two producers, one encoder:
//
//   stampItemImages    — downloads each menu item image from the public bucket,
//                        writes its ladder to public/images/items/, and stamps
//                        `local_key` onto the record so the generated menu
//                        module points at the local variants.
//   optimizeSiteImages — walks the site's own originals in assets/images/ (kept
//                        out of public/ so the full-res files never reach the
//                        deploy bundle) and writes their ladders to
//                        public/images/.
//
// Both emit `<base>-<width>.avif`, which is what the loader in ../images.ts
// resolves an extension-less `/images/...` src to.
//
// Runs in the site's cwd during scripts/prebuild.ts — never in the browser.
import { existsSync, mkdirSync, readdirSync, statSync } from "fs";
import { readFile } from "fs/promises";
import { createRequire } from "module";
import path from "path";
import type { BaseItemImage } from "@zorgo/universal/interfaces";
import type { Menu } from "@zorgo/universal/utils/menuUtils";
import { menuImageUrl } from "@zorgo/universal/utils/menuUtils";
import { ITEM_IMAGE_PREFIX, IMAGE_WIDTHS } from "../images";

/**
 * Encoder and loader share one width list — see images.ts. Changing it requires
 * regenerating every site's variants, or the loader requests a rung that was
 * never written.
 */
export { IMAGE_WIDTHS };

/**
 * AVIF only: a custom next/image loader returns a single URL and so cannot do
 * Accept-header format negotiation. AVIF is the smaller of the two and is
 * universally supported in current browsers; anything older falls back to the
 * bucket URL only when the whole download failed, not per-format.
 */
const AVIF_QUALITY = 60;

/**
 * Where a site keeps the full-res originals prebuild is allowed to re-encode.
 * Deliberately outside public/ — an original is build input, not an asset, and
 * a 9 MB JPEG sitting in public/ uploads to the Worker on every deploy for
 * nothing.
 */
export const SITE_IMAGE_SOURCE_DIR = "assets/images";

/** What sharp will read out of that directory. Anything else is left alone. */
const SOURCE_EXTENSIONS = /\.(jpe?g|png|webp|avif|tiff?|gif)$/i;

type Sharp = typeof import("sharp").default;

/**
 * sharp is pinned in the site's package.json, not this package's, so a bare
 * `import("sharp")` resolves from wherever this bundle happens to live and fails
 * under pnpm's isolated linker. Resolve it from the site root instead — the same
 * thing Next does for its own optimizer.
 */
function loadSharp(root: string): Sharp {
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

/** Absolute path of one variant file, for any `<base>-<width>.avif` ladder. */
function variantPath(outBase: string, width: number): string {
	return `${outBase}-${width}.avif`;
}

/**
 * Writes the full AVIF ladder for one source buffer at `<outBase>-<width>.avif`.
 * Throws on an unreadable or undecodable source — every caller catches, because
 * one bad image must not fail a build.
 */
async function encodeLadder(source: Buffer, outBase: string, sharp: Sharp): Promise<void> {
	mkdirSync(path.dirname(outBase), { recursive: true });
	for (const width of IMAGE_WIDTHS) {
		// withoutEnlargement: a source narrower than a rung is written at its own
		// width, so that rung's srcset descriptor overstates it slightly. The
		// browser then picks a wider candidate than it needs — wasteful in bytes
		// only when someone uploads a tiny image.
		await sharp(source)
			.resize({ width, withoutEnlargement: true })
			.avif({ quality: AVIF_QUALITY })
			.toFile(variantPath(outBase, width));
	}
}

// ---------------------------------------------------------------------------
// Menu item images (downloaded from the bucket)
// ---------------------------------------------------------------------------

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

/** Absolute path of one item variant file. */
export function itemImageVariantPath(root: string, key: string, width: number): string {
	return variantPath(path.join(root, "public", ITEM_IMAGE_PREFIX, key), width);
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

	const outBase = path.join(root, "public", ITEM_IMAGE_PREFIX, key);
	if (IMAGE_WIDTHS.every((width) => existsSync(variantPath(outBase, width)))) return key;

	const url = menuImageUrl(image, true);
	if (!url) return null;

	try {
		const res = await fetch(url);
		if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
		await encodeLadder(Buffer.from(await res.arrayBuffer()), outBase, loadSharp(root));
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

// ---------------------------------------------------------------------------
// Site-authored images (read off disk)
// ---------------------------------------------------------------------------

/** Every encodable file under `dir`, as paths relative to it. */
function collectSources(dir: string, prefix = ""): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
		if (entry.isDirectory()) return collectSources(path.join(dir, entry.name), rel);
		return SOURCE_EXTENSIONS.test(entry.name) ? [rel] : [];
	});
}

/**
 * `Lemonades_Web_4x6 web.png` -> `Lemonades_Web_4x6-web`, the extension-less
 * path the site references as `/images/<key>`. Directory structure survives;
 * anything that would need escaping in a URL — or a second dot, which would make
 * the loader read the src as an already-extensioned asset and pass it through —
 * does not.
 */
export function siteImageKey(relativePath: string): string {
	return relativePath
		.replace(/\.[^./]+$/, "")
		.split("/")
		.map((segment) => segment.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-|-$/g, ""))
		.join("/");
}

/** True when every rung exists and is at least as new as the source. */
function laddersAreFresh(sourcePath: string, outBase: string): boolean {
	const sourceMtime = statSync(sourcePath).mtimeMs;
	return IMAGE_WIDTHS.every((width) => {
		const file = variantPath(outBase, width);
		return existsSync(file) && statSync(file).mtimeMs >= sourceMtime;
	});
}

/**
 * Encodes every original in `<root>/assets/images/` into public/images/, so the
 * site can reference `/images/<key>` and get the ladder. No-op for a site that
 * has no such directory.
 *
 * Re-encodes only what changed: a variant older than its source is stale, and
 * mtime is the right signal here because these files are edited in place (unlike
 * item images, whose keys are content-addressed).
 *
 * ponytail: never deletes. Renaming a source leaves its old variants in
 * public/images/ to deploy as dead weight — clear them by hand, or add a sweep
 * here if it starts mattering.
 */
export async function optimizeSiteImages(root: string): Promise<void> {
	const sourceDir = path.join(root, SITE_IMAGE_SOURCE_DIR);
	if (!existsSync(sourceDir)) return;

	const sources = collectSources(sourceDir);
	if (sources.length === 0) return;

	const sharp = loadSharp(root);
	const claimed = new Map<string, string>();
	let encoded = 0;
	let failed = 0;

	for (const relativePath of sources) {
		const key = siteImageKey(relativePath);

		// Two sources can sanitize to one key (food.jpg + food.png). Skipping the
		// second is arbitrary, but silently overwriting the first is worse.
		const clash = claimed.get(key);
		if (clash) {
			console.warn(
				`prebuild: ${relativePath} and ${clash} both map to /images/${key} — skipping ${relativePath}`,
			);
			continue;
		}
		claimed.set(key, relativePath);

		const sourcePath = path.join(sourceDir, relativePath);
		const outBase = path.join(root, "public", "images", key);
		if (laddersAreFresh(sourcePath, outBase)) continue;

		try {
			await encodeLadder(await readFile(sourcePath), outBase, sharp);
			encoded++;
		} catch (err) {
			failed++;
			console.error(`prebuild: site image ${relativePath} failed:`, err);
		}
	}

	console.log(
		`prebuild: ${sources.length} site images (${encoded} encoded, ` +
			`${sources.length - encoded - failed} cached, ${failed} failed)`,
	);
}
