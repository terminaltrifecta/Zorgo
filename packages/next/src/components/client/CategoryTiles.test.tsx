import { describe, it, expect } from "vitest";
import type { ReactElement } from "react";
import type { Category, MenuItem } from "@zorgo/universal/interfaces";
import type { Menu } from "@zorgo/universal/utils/menuUtils";
import { CategoryTiles } from "./CategoryTiles";

// No hooks, so calling the component returns its element tree directly.
function walk(node: unknown, hits: ReactElement[] = []): ReactElement[] {
	if (Array.isArray(node)) {
		for (const child of node) walk(child, hits);
		return hits;
	}
	if (!node || typeof node !== "object" || !("props" in node)) return hits;
	const element = node as ReactElement<{ children?: unknown }>;
	hits.push(element);
	walk(element.props?.children, hits);
	return hits;
}

const category = (category_id: number, name: string) =>
	({ category_id, name, rules: [] }) as Category;

const item = (base_item_id: number, category_id: number, image?: string) =>
	({
		base_item_id,
		category_id,
		name: `Item ${base_item_id}`,
		images: image ? [{ local_key: image }] : [],
		variants: [{ item_id: base_item_id, price: 1299 }],
	}) as unknown as MenuItem;

const menu = (categories: Category[], items: MenuItem[]) =>
	({ categories, items, components: [], rules: [] }) as Menu;

const tiles = (element: ReactElement | null) =>
	walk(element).filter((n) => typeof (n.props as { href?: string }).href === "string");

describe("CategoryTiles", () => {
	it("renders nothing when no category has items", () => {
		expect(
			CategoryTiles({ menu: menu([category(1, "Pizzas")], []) }),
		).toBeNull();
	});

	it("links each category to its anchor on the menu page", () => {
		const element = CategoryTiles({
			menu: menu(
				[category(1, "Detroit Pizzas"), category(2, "Sides")],
				[item(10, 1), item(11, 2)],
			),
		});
		expect(tiles(element).map((n) => (n.props as { href: string }).href)).toEqual(
			["/menu#detroit-pizzas", "/menu#sides"],
		);
	});

	it("skips a category with no items", () => {
		const element = CategoryTiles({
			menu: menu(
				[category(1, "Pizzas"), category(2, "Empty")],
				[item(10, 1)],
			),
		});
		expect(tiles(element)).toHaveLength(1);
	});

	it("borrows the first item in the category that has a photo", () => {
		const element = CategoryTiles({
			menu: menu(
				[category(1, "Pizzas")],
				[item(10, 1), item(11, 1, "pie"), item(12, 1, "other")],
			),
		});
		expect(tiles(element)[0].props).toMatchObject({
			item: { base_item_id: 11 },
		});
	});

	it("falls back to the first item when nothing in the category has a photo", () => {
		const element = CategoryTiles({
			menu: menu([category(1, "Pizzas")], [item(10, 1), item(11, 1)]),
		});
		// the tile is labelled by the category, not by the item it borrowed
		expect(tiles(element)[0].props).toMatchObject({
			item: { base_item_id: 10 },
			label: "Pizzas",
		});
	});

	it("points at a custom menu path", () => {
		const element = CategoryTiles({
			menu: menu([category(1, "Pizzas")], [item(10, 1)]),
			menuHref: "/order",
		});
		expect((tiles(element)[0].props as { href: string }).href).toBe(
			"/order#pizzas",
		);
	});
});
