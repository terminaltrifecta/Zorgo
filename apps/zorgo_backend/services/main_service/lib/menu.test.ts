import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Menu } from "@zorgo/universal";
import { Platforms } from "@zorgo/universal/interfaces";
import { fetchMenu, sortByPopularity, sortOptionsByPopularity } from "./menu";

const exclusions = { categoryIds: [254], baseItemIds: [509], itemIds: [] as number[] };

const { fakeSupabase, cacheKeys, getMenu, getMenuExclusions } = vi.hoisted(() => ({
	fakeSupabase: { tag: "supabase" },
	cacheKeys: [] as string[],
	getMenu: vi.fn(
		async (_client: unknown, _franchiseId: number, _exclusions?: unknown) => ({
			items: [],
			categories: [],
			components: [],
			rules: [],
		}),
	),
	getMenuExclusions: vi.fn(
		async (
			_client: unknown,
			_franchiseId: number,
			_locationId: number,
			_platform: Platforms,
		) => ({ categoryIds: [254], baseItemIds: [509], itemIds: [] as number[] }),
	),
}));

vi.mock("./clients", () => ({ supabase: fakeSupabase }));
vi.mock("./cache", () => ({
	cached: (key: string, _ttl: number, fn: () => Promise<unknown>) => {
		cacheKeys.push(key);
		return fn();
	},
}));
vi.mock("@zorgo/universal/utils/menuUtils", async (importOriginal) => ({
	...(await importOriginal<object>()),
	getMenu,
	getMenuExclusions,
}));

describe("fetchMenu", () => {
	beforeEach(() => {
		cacheKeys.length = 0;
		getMenu.mockClear();
		getMenuExclusions.mockClear();
	});

	it("passes the platform's visibility exclusions into getMenu", async () => {
		await fetchMenu(16);

		expect(getMenuExclusions).toHaveBeenCalledWith(fakeSupabase, 16, 0, Platforms.Website);
		expect(getMenu).toHaveBeenCalledWith(fakeSupabase, 16, exclusions, true);
	});

	it("defaults to the website platform and honors an explicit one", async () => {
		await fetchMenu(16);
		await fetchMenu(16, Platforms.Kiosk);

		expect(getMenuExclusions.mock.calls.map((call) => call[3])).toEqual([
			Platforms.Website,
			Platforms.Kiosk,
		]);
	});

	it("keys the cache by platform so one platform cannot serve another", async () => {
		await fetchMenu(16);
		await fetchMenu(16, Platforms.Kiosk);

		expect(cacheKeys).toEqual(["menu:16:website", "menu:16:kiosk"]);
	});
});

describe("sortByPopularity", () => {
	// Subs (category 1) outsells nothing; Specialty Pizzas (category 2) is the
	// best-seller — it should surface above Subs even though Subs was curated first.
	const menu = {
		categories: [
			{ category_id: 1, name: "Subs" },
			{ category_id: 2, name: "Specialty Pizzas" },
		],
		items: [
			{ base_item_id: 10, category_id: 1, name: "Italian Sub", variants: [{ item_id: 100 }] },
			{ base_item_id: 20, category_id: 2, name: "Meat Lovers", variants: [{ item_id: 200 }] },
			{ base_item_id: 21, category_id: 2, name: "Veggie", variants: [{ item_id: 210 }] },
		],
		components: [],
		rules: [],
	} as unknown as Menu;

	it("ranks categories and base items by total order quantity, most-ordered first", () => {
		const popularity = new Map([
			[100, 5], // Italian Sub
			[200, 50], // Meat Lovers
			[210, 1], // Veggie
		]);

		const sorted = sortByPopularity(menu, popularity);

		expect(sorted.categories.map((c) => c.category_id)).toEqual([2, 1]);
		expect(sorted.items.map((i) => i.base_item_id)).toEqual([20, 10, 21]);
	});

	it("keeps curated order as a stable tiebreak when nothing has sold", () => {
		const sorted = sortByPopularity(menu, new Map());

		expect(sorted.categories.map((c) => c.category_id)).toEqual([1, 2]);
		expect(sorted.items.map((i) => i.base_item_id)).toEqual([10, 20, 21]);
	});
});

describe("sortOptionsByPopularity", () => {
	// buildMenu (in @zorgo/next) doesn't deep-clone: category.rules, item.rules
	// and variant.rules hold the *same* Rule object references as menu.rules,
	// just filtered into more places — a customization picker reads a rule off
	// an item or variant, never off menu.rules directly. So the fixture mirrors
	// that shape: one shared rule object planted in all four locations.
	const rule = {
		rule_id: 1,
		group_name: "Protein",
		components: [
			{ component_id: 1, name: "Falafel", sort_index: 0 },
			{ component_id: 2, name: "Grilled Chicken Breast", sort_index: 1 },
			{ component_id: 3, name: "Steak", sort_index: 2 },
		],
		items: [{ item_id: 9, name: "Extra Side", sort_index: 3 }],
	};
	const menu = {
		rules: [rule],
		categories: [{ category_id: 1, rules: [rule] }],
		items: [
			{
				base_item_id: 1,
				rules: [rule],
				variants: [{ item_id: 100, rules: [rule] }],
			},
		],
	} as unknown as Menu;

	// Raw array order, unsorted — catering-menu.ts's buildRuleOptions reads the
	// components/items arrays directly and never looks at sort_index, so the
	// arrays themselves (not just the field) have to end up in rank order.
	const componentOrder = (m: Menu) => (m.rules[0]!.components ?? []).map((o) => o.name);
	const itemOrder = (m: Menu) => (m.rules[0]!.items ?? []).map((o) => o.name);

	it("puts the most-picked options first, in the arrays themselves and in sort_index", () => {
		const sorted = sortOptionsByPopularity(
			menu,
			new Map([
				["component:2", 40],
				["item:9", 5],
				["component:3", 1],
			]),
		);
		expect(componentOrder(sorted)).toEqual(["Grilled Chicken Breast", "Steak", "Falafel"]);
		expect(itemOrder(sorted)).toEqual(["Extra Side"]);
		expect(sorted.rules[0]!.components!.map((c) => c.sort_index)).toEqual([0, 2, 3]);

		// category.rules, item.rules and variant.rules must show the identical
		// reordered rule, not the stale pre-sort object buildMenu filtered in.
		const nameOrder = (r: { components?: { name: string }[]; items?: { name: string }[] }) =>
			[...(r.components ?? []), ...(r.items ?? [])].map((o) => o.name);
		expect(nameOrder(sorted.categories[0]!.rules![0]!)).toEqual(nameOrder(sorted.rules[0]!));
		expect(nameOrder(sorted.items[0]!.rules![0]!)).toEqual(nameOrder(sorted.rules[0]!));
		expect(nameOrder(sorted.items[0]!.variants[0]!.rules![0]!)).toEqual(nameOrder(sorted.rules[0]!));
	});

	it("keeps curated order when nothing has been picked", () => {
		const sorted = sortOptionsByPopularity(menu, new Map());
		expect(componentOrder(sorted)).toEqual(["Falafel", "Grilled Chicken Breast", "Steak"]);
		expect(itemOrder(sorted)).toEqual(["Extra Side"]);
	});
});
