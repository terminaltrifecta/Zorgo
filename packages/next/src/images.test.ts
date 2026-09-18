import { describe, it, expect } from "vitest";
import imageLoader, { IMAGE_WIDTHS, ITEM_IMAGE_PREFIX, menuImageUrl } from "./images";
import { siteImageKey } from "./internal/images";
import type { BaseItemImage } from "@zorgo/universal/interfaces";

const src = "/images/items/base_items-511-raw-20260810201520-b-52-bomber";

describe("imageLoader", () => {
	it("snaps up to the smallest rung that covers the request", () => {
		expect(imageLoader({ src, width: 1 })).toBe(`${src}-384.avif`);
		expect(imageLoader({ src, width: 384 })).toBe(`${src}-384.avif`);
		expect(imageLoader({ src, width: 385 })).toBe(`${src}-640.avif`);
		expect(imageLoader({ src, width: 1080 })).toBe(`${src}-1080.avif`);
	});

	it("clamps requests above the widest rung instead of inventing a file", () => {
		expect(imageLoader({ src, width: 3840 })).toBe(`${src}-1920.avif`);
	});

	it("only ever names a rung prebuild actually wrote", () => {
		for (const width of [1, 200, 384, 500, 640, 900, 1080, 1500, 2000]) {
			const rung = Number(imageLoader({ src, width }).match(/-(\d+)\.avif$/)![1]);
			expect(IMAGE_WIDTHS).toContain(rung);
		}
	});

	it("gives site images the same ladder as item images", () => {
		expect(imageLoader({ src: "/images/food", width: 900 })).toBe(
			"/images/food-1080.avif",
		);
		expect(imageLoader({ src: "/images/catering/gyro-bar", width: 300 })).toBe(
			"/images/catering/gyro-bar-384.avif",
		);
	});

	it("passes anything without a ladder through untouched", () => {
		const bucket =
			"https://x.supabase.co/storage/v1/object/public/product-images/base_items/511/raw/a.jpg";
		// a bucket URL prebuild could not localize
		expect(imageLoader({ src: bucket, width: 640 })).toBe(bucket);
		// an extension means a plain asset: the prebuilt logo, a video poster
		expect(imageLoader({ src: "/images/logo.png", width: 640 })).toBe("/images/logo.png");
		expect(imageLoader({ src: "/images/hero-poster.jpg", width: 640 })).toBe(
			"/images/hero-poster.jpg",
		);
		// outside /images/ entirely
		expect(imageLoader({ src: "/videos/hero.webm", width: 640 })).toBe("/videos/hero.webm");
	});
});

function image(overrides: Partial<BaseItemImage>): BaseItemImage {
	return { image_id: 1, base_item_id: 511, alias: "bomber", ...overrides };
}

describe("menuImageUrl", () => {
	it("resolves a localized image to its local key path", () => {
		expect(menuImageUrl(image({ local_key: "base_items-511-raw-a-b-52-bomber" }))).toBe(
			`${ITEM_IMAGE_PREFIX}base_items-511-raw-a-b-52-bomber`,
		);
	});

	it("derives the local key from the storage path when local_key is missing (live-fetched menu), never the bucket", () => {
		expect(
			menuImageUrl(image({ raw_path: "base_items/511/raw/a.jpg", local_key: null })),
		).toBe(`${ITEM_IMAGE_PREFIX}base_items-511-raw-a`);
		expect(
			menuImageUrl(image({ raw_path: "x.jpg", processed_path: "base_items/511/p.png" })),
		).toBe(`${ITEM_IMAGE_PREFIX}base_items-511-p`);
	});

	it("returns null for no image and for a null/undefined argument", () => {
		expect(menuImageUrl(image({ local_key: undefined }))).toBeNull();
		expect(menuImageUrl(null)).toBeNull();
		expect(menuImageUrl(undefined)).toBeNull();
	});
});

describe("siteImageKey", () => {
	it("drops the extension and keeps directories", () => {
		expect(siteImageKey("food.JPG")).toBe("food");
		expect(siteImageKey("catering/gyro-bar.jpg")).toBe("catering/gyro-bar");
		expect(siteImageKey("cater_trays.png")).toBe("cater_trays");
	});

	it("produces a key the loader will not mistake for a plain asset", () => {
		const key = siteImageKey("Lemonades_Web_4x6 web.png");
		expect(key).toBe("Lemonades_Web_4x6-web");
		expect(imageLoader({ src: `/images/${key}`, width: 640 })).toBe(
			`/images/${key}-640.avif`,
		);
	});

	it("strips characters that would need escaping in a URL", () => {
		expect(siteImageKey("a photo (final)@2x.jpg")).toBe("a-photo-final-2x");
	});
});
