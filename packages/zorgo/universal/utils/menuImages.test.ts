import { describe, expect, it } from "vitest";
import { SUPABASE_URL } from "../constants";
import type { BaseItemImage } from "../interfaces";
import { attachImages, menuImageUrl } from "./menuUtils";

const bucket = `${SUPABASE_URL}/storage/v1/object/public/product-images`;

function image(overrides: Partial<BaseItemImage>): BaseItemImage {
	return { image_id: 1, base_item_id: 1, alias: "Taco", ...overrides };
}

describe("menuImageUrl", () => {
	it("returns null without an image or a path", () => {
		expect(menuImageUrl(undefined)).toBeNull();
		expect(menuImageUrl(null)).toBeNull();
		expect(menuImageUrl(image({}))).toBeNull();
	});

	it("prefers the processed path over the raw one", () => {
		const url = menuImageUrl(
			image({ raw_path: "a/raw.png", processed_path: "a/processed.png" }),
		);
		expect(url).toBe(`${bucket}/a/processed.png`);
	});

	it("falls back to the raw path", () => {
		expect(menuImageUrl(image({ raw_path: "a/raw.png" }))).toBe(
			`${bucket}/a/raw.png`,
		);
	});

	it("uses a prebuilt local variant when one exists", () => {
		const img = image({ raw_path: "a/raw.png", local_key: "taco-1" });
		expect(menuImageUrl(img)).toBe("/images/items/taco-1");
	});

	it("ignores local_key when an absolute url is demanded", () => {
		// OG tags and any surface without a prebuild need a url a crawler can fetch
		const img = image({ raw_path: "a/raw.png", local_key: "taco-1" });
		expect(menuImageUrl(img, true)).toBe(`${bucket}/a/raw.png`);
	});

	it("returns null for a local_key with no bucket path behind it", () => {
		expect(menuImageUrl(image({ local_key: "taco-1" }), true)).toBeNull();
	});
});

describe("attachImages", () => {
	const baseItems = [
		{ base_item_id: 1, name: "Taco" },
		{ base_item_id: 2, name: "Burrito" },
	];

	it("gives items with no images an empty array, not undefined", () => {
		expect(attachImages(baseItems, [])).toEqual([
			{ base_item_id: 1, name: "Taco", images: [] },
			{ base_item_id: 2, name: "Burrito", images: [] },
		]);
	});

	it("routes each image to its own base item", () => {
		const a = image({ image_id: 10, base_item_id: 1 });
		const b = image({ image_id: 11, base_item_id: 2 });
		const [taco, burrito] = attachImages(baseItems, [a, b]);
		expect(taco.images).toEqual([a]);
		expect(burrito.images).toEqual([b]);
	});

	it("preserves input order so images[0] is the primary image", () => {
		const first = image({ image_id: 30, base_item_id: 1, sort_index: 0 });
		const second = image({ image_id: 20, base_item_id: 1, sort_index: 1 });
		const [taco] = attachImages(baseItems, [first, second]);
		expect(taco.images.map((i) => i.image_id)).toEqual([30, 20]);
	});

	it("drops images belonging to base items that were not fetched", () => {
		const orphan = image({ image_id: 99, base_item_id: 404 });
		const [taco, burrito] = attachImages(baseItems, [orphan]);
		expect(taco.images).toEqual([]);
		expect(burrito.images).toEqual([]);
	});

	it("does not mutate the base items it was given", () => {
		const input = [{ base_item_id: 1, name: "Taco" }];
		attachImages(input, [image({ base_item_id: 1 })]);
		expect(input[0]).not.toHaveProperty("images");
	});
});
