import { describe, it, expect } from "vitest";
import type { MenuItem } from "@zorgo/universal/interfaces";
import type { Menu } from "@zorgo/universal/utils/menuUtils";
import { menuItemMetadata } from "./item-page";

const item = (over: Partial<MenuItem> = {}): MenuItem =>
	({
		base_item_id: 329,
		name: "Greek Ranch Chicken Bowl",
		images: [],
		variants: [],
		...over,
	}) as unknown as MenuItem;

const menu = (items: MenuItem[]): Menu =>
	({ items, categories: [], components: [], rules: [] }) as Menu;

describe("menuItemMetadata", () => {
	it("resolves a localized image to a concrete local AVIF file for og/twitter", () => {
		const metadata = menuItemMetadata(
			menu([item({ images: [{ local_key: "base_items-329-greek-ranch" }] } as Partial<MenuItem>)]),
			"greek-ranch-chicken-bowl-329",
		);
		expect(metadata.openGraph?.images).toEqual([
			"/images/items/base_items-329-greek-ranch-1080.avif",
		]);
	});

	it("derives the local path rather than leaking a bucket URL when unstamped", () => {
		const metadata = menuItemMetadata(
			menu([
				item({
					images: [{ processed_path: "base_items/329/raw/a.png" }],
				} as Partial<MenuItem>),
			]),
			"greek-ranch-chicken-bowl-329",
		);
		expect(metadata.openGraph?.images).toEqual(["/images/items/base_items-329-raw-a-1080.avif"]);
	});

	it("omits the image when the item has none", () => {
		const metadata = menuItemMetadata(menu([item()]), "greek-ranch-chicken-bowl-329");
		expect(metadata.openGraph?.images).toBeUndefined();
	});

	it("returns empty metadata for a slug the menu does not contain", () => {
		expect(menuItemMetadata(menu([item()]), "nonexistent-999")).toEqual({});
	});
});
