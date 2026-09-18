import { describe, it, expect } from "vitest";
import type { ReactElement } from "react";
import type { MenuItem } from "@zorgo/universal/interfaces";
import type { Menu } from "@zorgo/universal/utils/menuUtils";
import { ItemCard } from "./ItemCard";

// ItemCard has no hooks, so calling it returns the element tree directly — no
// DOM or renderer needed to assert on the branches that matter.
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

const render = (element: ReactElement | null) => walk(element);

const item = (over: Partial<MenuItem> = {}): MenuItem =>
	({
		base_item_id: 521,
		name: "Cheese Pizza",
		images: [],
		variants: [{ item_id: 1, base_item_id: 521, name: "Large", price: 1299 }],
		...over,
	}) as unknown as MenuItem;

const menu = (items: MenuItem[]): Menu =>
	({ items, categories: [], components: [], rules: [] }) as Menu;

const text = (nodes: ReactElement[]) =>
	nodes
		.map((n) => (n.props as { children?: unknown }).children)
		.filter((c) => typeof c === "string")
		.join("|");

describe("ItemCard", () => {
	it("renders nothing for a bid the menu does not contain", () => {
		expect(ItemCard({ menu: menu([item()]), bid: 999 })).toBeNull();
	});

	it("resolves an item by bid and links to its slug", () => {
		const nodes = render(ItemCard({ menu: menu([item()]), bid: 521 }));
		expect(nodes[0].props).toMatchObject({
			href: "/menu/cheese-pizza-521",
		});
	});

	it("falls back to the item name when there is no image", () => {
		const nodes = render(ItemCard({ item: item() }));
		expect(nodes.some((n) => "src" in (n.props as object))).toBe(false);
		// the placeholder keeps the box filled, so the card cannot shrink
		expect(text(nodes)).toContain("Cheese Pizza");
	});

	it("uses the localized image and lets next/image optimize it", () => {
		const nodes = render(
			ItemCard({
				item: item({
					images: [{ local_key: "base_items-521-cheese-pizza" }],
				} as Partial<MenuItem>),
			}),
		);
		const image = nodes.find((n) => "src" in (n.props as object))!;
		expect(image.props).toMatchObject({
			src: "/images/items/base_items-521-cheese-pizza",
		});
	});

	it("derives the local path when the image has no local_key (never serves the bucket)", () => {
		const nodes = render(
			ItemCard({
				item: item({
					images: [{ processed_path: "franchise/16/pizza.png" }],
				} as Partial<MenuItem>),
			}),
		);
		const img = nodes.find((n) => "src" in (n.props as object));
		expect(img?.props).toMatchObject({ src: "/images/items/franchise-16-pizza" });
	});

	it("overrides the link target and the name", () => {
		const nodes = render(
			ItemCard({ item: item(), href: "/menu#pizzas", label: "Pizzas" }),
		);
		expect(nodes[0].props).toMatchObject({ href: "/menu#pizzas" });
		expect(text(nodes)).toContain("Pizzas");
		expect(text(nodes)).not.toContain("Cheese Pizza");
	});

	it("emits MenuItem JSON-LD only when asked", () => {
		const html = (props: object) =>
			JSON.stringify(
				render(ItemCard({ item: item(), ...props } as never)).map(
					(n) => n.props,
				),
			);
		expect(html({})).not.toContain("application/ld+json");
		expect(html({ jsonLd: true })).toContain("application/ld+json");
	});

	it("shows the promo price above the struck-through original", () => {
		const nodes = render(
			ItemCard({
				item: item({
					variants: [
						{ price: 1299, display_price: 999 },
					] as MenuItem["variants"],
				}),
			}),
		);
		expect(text(nodes)).toContain("$9.99|$12.99");
	});

	it("shows one price when display_price is not a discount", () => {
		const nodes = render(
			ItemCard({
				item: item({
					variants: [
						{ price: 1299, display_price: 1299 },
					] as MenuItem["variants"],
				}),
			}),
		);
		expect(text(nodes)).toContain("Cheese Pizza|$12.99");
		expect(text(nodes)).not.toContain("$12.99|$12.99");
	});
});
