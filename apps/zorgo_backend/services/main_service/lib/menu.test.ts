import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Menu } from "@zorgo/universal";
import { Platforms } from "@zorgo/universal/interfaces";
import { fetchMenu, sortByPopularity } from "./menu";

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
vi.mock("@zorgo/universal/utils/menuUtils", () => ({ getMenu, getMenuExclusions }));

describe("fetchMenu", () => {
	beforeEach(() => {
		cacheKeys.length = 0;
		getMenu.mockClear();
		getMenuExclusions.mockClear();
	});

	it("passes the platform's visibility exclusions into getMenu", async () => {
		await fetchMenu(16);

		expect(getMenuExclusions).toHaveBeenCalledWith(fakeSupabase, 16, 0, Platforms.Website);
		expect(getMenu).toHaveBeenCalledWith(fakeSupabase, 16, exclusions);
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
