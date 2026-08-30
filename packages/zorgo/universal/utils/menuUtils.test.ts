import { describe, expect, it } from "vitest";
import type { Rule } from "../interfaces";
import { getCateringBaseItemIds, getMenu, getRules, ruleOptionDefs } from "./menuUtils";

// ZOR-396: getCateringBaseItemIds decides catering purely by category.is_catering,
// never by per_person — this is the query that used to filter base_items on
// `per_person is not null`, which is how a category never got checked at all.
function fakeSupabase(categories: { category_id: number }[], baseItems: { base_item_id: number }[]) {
	const chain = (data: unknown[]): any => ({
		eq: () => chain(data),
		in: () => chain(data),
		throwOnError: async () => ({ data, error: null }),
	});
	return {
		from: (table: string) => ({
			select: () => chain(table === "categories" ? categories : baseItems),
		}),
	} as any;
}

describe("getCateringBaseItemIds", () => {
	it("resolves base items through catering categories, not per_person", async () => {
		const supabase = fakeSupabase(
			[{ category_id: 231 }],
			[{ base_item_id: 348 }, { base_item_id: 499 }],
		);
		expect(await getCateringBaseItemIds(supabase, 15)).toEqual([348, 499]);
	});

	it("returns no base items when the franchise has no catering category", async () => {
		const supabase = fakeSupabase([], []);
		expect(await getCateringBaseItemIds(supabase, 15)).toEqual([]);
	});
});

// --- menu display ordering (sort_index) -------------------------------------

/** Captures every .order() call and resolves to `rows`, PostgREST-style. */
function captureOrders(rows: unknown[]) {
	const orders: [string, unknown][] = [];
	const chain: any = {
		select: () => chain,
		eq: () => chain,
		in: () => chain,
		not: () => chain,
		or: () => chain,
		order: (column: string, options: unknown) => {
			orders.push([column, options]);
			return chain;
		},
		then: (resolve: (value: unknown) => unknown) => resolve({ data: rows, error: null }),
	};
	return { supabase: { from: () => chain } as any, orders };
}

describe("menu ordering", () => {
	// nullsFirst:false is the load-bearing flag: without it the unpinned majority
	// (sort_index NULL) sorts above every curated row and the whole feature
	// silently inverts.
	it("orders categories by curated index with nulls last, then name", async () => {
		const { supabase, orders } = captureOrders([]);
		await getMenu(supabase, 15);
		expect(orders).toEqual([
			["sort_index", { ascending: true, nullsFirst: false }],
			["name", { ascending: true, nullsFirst: false }],
		]);
	});

	it("sorts a rule's components by curated index, then alphabetically", async () => {
		const { supabase } = captureOrders([
			{
				rule_id: 443,
				base_item_id: 348,
				group_name: "Choose your spreads",
				min_selection: 1,
				max_selection: 2,
				included_quantity: 2,
				sort_index: 20,
				rule_items: [],
				rule_components: [
					{ component_id: 3, sort_index: null, components: { name: "Tzatziki" } },
					{ component_id: 1, sort_index: 10, components: { name: "Spicy Feta" } },
					{ component_id: 2, sort_index: null, components: { name: "Hummus" } },
				],
			},
		]);

		const [rule] = await getRules(supabase, undefined, undefined, undefined, false, [443]);
		expect(rule!.components?.map((c) => c.name)).toEqual([
			"Spicy Feta", // pinned
			"Hummus", // unpinned, alphabetical
			"Tzatziki",
		]);
	});
});

describe("ruleOptionDefs", () => {
	const mixed: Rule = {
		group_name: "Select Proteins",
		min_selection: 1,
		included_quantity: 2,
		components: [
			{ component_id: 1, name: "Chicken", quantity: 1, upcharge_price: 0, sort_index: 30 },
			{ component_id: 2, name: "Gyro", quantity: 1, upcharge_price: 0, sort_index: 10 },
		],
		items: [
			{ item_id: 9, name: "Falafel", quantity: 1, upcharge_price: 200, sort_index: 20 },
		],
	};

	// The two tables share one sequence, so a curated rule interleaves them —
	// the old behaviour concatenated every component ahead of every item.
	it("interleaves components and items on the shared sort_index", () => {
		expect(ruleOptionDefs(mixed).map((option) => option.key)).toEqual([
			"component:2",
			"item:9",
			"component:1",
		]);
	});

	it("falls back to alphabetical across both tables when nothing is pinned", () => {
		const unpinned: Rule = {
			...mixed,
			components: mixed.components!.map((c) => ({ ...c, sort_index: null })),
			items: mixed.items!.map((i) => ({ ...i, sort_index: null })),
		};
		expect(ruleOptionDefs(unpinned).map((option) => option.name)).toEqual([
			"Chicken",
			"Falafel",
			"Gyro",
		]);
	});
});
