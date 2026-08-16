import { describe, it, expect } from "vitest";
import itemImageLoader, { ITEM_IMAGE_WIDTHS } from "./images";

const src = "/images/items/base_items-511-raw-20260810201520-b-52-bomber";

describe("itemImageLoader", () => {
	it("snaps up to the smallest rung that covers the request", () => {
		expect(itemImageLoader({ src, width: 1 })).toBe(`${src}-384.avif`);
		expect(itemImageLoader({ src, width: 384 })).toBe(`${src}-384.avif`);
		expect(itemImageLoader({ src, width: 385 })).toBe(`${src}-640.avif`);
		expect(itemImageLoader({ src, width: 1080 })).toBe(`${src}-1080.avif`);
	});

	it("clamps requests above the widest rung instead of inventing a file", () => {
		expect(itemImageLoader({ src, width: 3840 })).toBe(`${src}-1080.avif`);
	});

	it("only ever names a rung prebuild actually wrote", () => {
		for (const width of [1, 200, 384, 500, 640, 900, 1080, 2000]) {
			const rung = Number(itemImageLoader({ src, width }).match(/-(\d+)\.avif$/)![1]);
			expect(ITEM_IMAGE_WIDTHS).toContain(rung);
		}
	});

	it("passes non-prebuilt sources through untouched", () => {
		const bucket =
			"https://x.supabase.co/storage/v1/object/public/product-images/base_items/511/raw/a.jpg";
		expect(itemImageLoader({ src: bucket, width: 640 })).toBe(bucket);
		expect(itemImageLoader({ src: "/images/logo.png", width: 640 })).toBe(
			"/images/logo.png",
		);
	});
});
