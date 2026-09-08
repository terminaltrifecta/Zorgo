import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { attachOrderTranslations, getTranslationsMap } from "./translationUtils";
import type { Order, OrderItem } from "../interfaces";

/** Thin fake matching the chain shapes translationUtils/getFranchiseFeatureConfig actually call. */
function fakeClient(tables: Record<string, any[]>) {
	const from = (table: string) => {
		let rows = tables[table] ?? [];
		const builder: any = {
			select: () => builder,
			eq: (col: string, val: unknown) => {
				rows = rows.filter((r) => r[col] === val);
				return builder;
			},
			in: (col: string, vals: unknown[]) => {
				rows = rows.filter((r) => vals.includes(r[col]));
				return builder;
			},
			maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
			then: (resolve: (v: { data: any[]; error: null }) => void) =>
				resolve({ data: rows, error: null }),
		};
		return builder;
	};
	return { from } as unknown as SupabaseClient;
}

const item = (overrides: Partial<OrderItem>): OrderItem => ({
	item_id: 1,
	base_item_id: 1,
	name: "Beef Kabob",
	quantity: 1,
	price: 0,
	category_id: 1,
	...overrides,
});

const order = (overrides: Partial<Order>): Order => ({
	order_id: 1,
	customer: { customer_id: 1, first_name: "", last_name: "", phone: "" },
	location_id: 1,
	method_id: 0,
	type_id: 0,
	time_placed: new Date(),
	items: [],
	order_status: 0,
	charges: [],
	...overrides,
});

describe("getTranslationsMap", () => {
	it("returns an empty map without querying when there are no row ids", async () => {
		const client = fakeClient({});
		expect(await getTranslationsMap(client, "base_items", [], "name", "ar")).toEqual(new Map());
	});

	it("maps row_id to value for the requested table/field/locale", async () => {
		const client = fakeClient({
			translations: [
				{ table_name: "base_items", row_id: 590, field_name: "name", locale: "ar", value: "كباب حلبي" },
				{ table_name: "base_items", row_id: 591, field_name: "name", locale: "ar", value: "كباب الفلوجة" },
				{ table_name: "base_items", row_id: 590, field_name: "name", locale: "es", value: "no" },
			],
		});
		const map = await getTranslationsMap(client, "base_items", [590, 591], "name", "ar");
		expect(map.get(590)).toBe("كباب حلبي");
		expect(map.get(591)).toBe("كباب الفلوجة");
	});
});

describe("attachOrderTranslations", () => {
	it("leaves items untouched when the franchise has no receipts config", async () => {
		const client = fakeClient({
			locations: [{ location_id: 1, franchise_id: 17 }],
			franchise_feature_config: [],
			translations: [],
		});
		const [result] = await attachOrderTranslations(client, [
			order({ location_id: 1, items: [item({ base_item_id: 590 })] }),
		]);
		expect(result!.items[0]!.name_translations).toBeUndefined();
	});

	it("leaves items untouched when receipts languages is English-only", async () => {
		const client = fakeClient({
			locations: [{ location_id: 1, franchise_id: 17 }],
			franchise_feature_config: [{ franchise_id: 17, feature: "receipts", config: { languages: ["en"] } }],
			translations: [],
		});
		const [result] = await attachOrderTranslations(client, [
			order({ location_id: 1, items: [item({ base_item_id: 590 })] }),
		]);
		expect(result!.items[0]!.name_translations).toBeUndefined();
	});

	it("attaches translated names for each configured non-English language", async () => {
		const client = fakeClient({
			locations: [{ location_id: 1, franchise_id: 17 }],
			franchise_feature_config: [{ franchise_id: 17, feature: "receipts", config: { languages: ["en", "ar"] } }],
			translations: [
				{ table_name: "base_items", row_id: 590, field_name: "name", locale: "ar", value: "كباب حلبي" },
			],
		});
		const [result] = await attachOrderTranslations(client, [
			order({ location_id: 1, items: [item({ base_item_id: 590 })] }),
		]);
		expect(result!.items[0]!.name_translations).toEqual({ ar: "كباب حلبي" });
	});

	it("skips an item with no translation row rather than attaching an empty entry", async () => {
		const client = fakeClient({
			locations: [{ location_id: 1, franchise_id: 17 }],
			franchise_feature_config: [{ franchise_id: 17, feature: "receipts", config: { languages: ["en", "ar"] } }],
			translations: [],
		});
		const [result] = await attachOrderTranslations(client, [
			order({ location_id: 1, items: [item({ base_item_id: 999 })] }),
		]);
		expect(result!.items[0]!.name_translations).toBeUndefined();
	});

	it("only touches orders whose franchise opted in, in a mixed batch", async () => {
		const client = fakeClient({
			locations: [
				{ location_id: 1, franchise_id: 17 },
				{ location_id: 2, franchise_id: 15 },
			],
			franchise_feature_config: [{ franchise_id: 17, feature: "receipts", config: { languages: ["en", "ar"] } }],
			translations: [
				{ table_name: "base_items", row_id: 590, field_name: "name", locale: "ar", value: "كباب حلبي" },
			],
		});
		const [masgoof, zestia] = await attachOrderTranslations(client, [
			order({ order_id: 1, location_id: 1, items: [item({ base_item_id: 590 })] }),
			order({ order_id: 2, location_id: 2, items: [item({ base_item_id: 590 })] }),
		]);
		expect(masgoof!.items[0]!.name_translations).toEqual({ ar: "كباب حلبي" });
		expect(zestia!.items[0]!.name_translations).toBeUndefined();
	});
});
