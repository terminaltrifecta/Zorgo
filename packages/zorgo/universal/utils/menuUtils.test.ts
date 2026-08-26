import { describe, expect, it } from "vitest";
import { getCateringBaseItemIds } from "./menuUtils";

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
