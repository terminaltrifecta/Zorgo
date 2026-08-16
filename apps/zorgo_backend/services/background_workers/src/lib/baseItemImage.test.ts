import { beforeEach, describe, expect, it, vi } from "vitest";
import { setBaseItemImagePath } from "./baseItemImage";

/**
 * Minimal stand-in for the Supabase query builder: every method returns `this`
 * and records the call, so a test can assert which table/row was written without
 * a database. `.single()`/`.maybeSingle()`/awaiting all resolve the same result,
 * looked up per table from `results`.
 */
const calls: Array<{ table: string; op: string; args: unknown[] }> = [];
let results: Record<string, { data?: unknown; error?: unknown }> = {};

function builder(table: string) {
	const result = () => results[table] ?? { data: null, error: null };
	const chain: any = new Proxy(
		{},
		{
			get(_t, prop: string) {
				if (prop === "then")
					return (resolve: (v: unknown) => unknown) => resolve(result());
				if (prop === "single" || prop === "maybeSingle")
					return async () => result();
				return (...args: unknown[]) => {
					calls.push({ table, op: prop, args });
					return chain;
				};
			},
		},
	);
	return chain;
}

// hoisted above the import of baseItemImage.ts, so the real client is never built
vi.mock("./supabase", () => ({
	supabase: { from: (table: string) => builder(table) },
}));

function opArgs(op: string) {
	return calls.filter((c) => c.op === op).map((c) => c.args);
}

beforeEach(() => {
	calls.length = 0;
	results = {};
});

describe("setBaseItemImagePath", () => {
	it("writes to the imageId it was given, not the item's first image", async () => {
		// the regression this guards: an item with several images used to have
		// image #1 clobbered whenever any of its images finished processing
		results.base_item_images = { data: { image_id: 1 }, error: null };

		await setBaseItemImagePath({
			baseItemId: 42,
			imageId: 77,
			processedPath: "base_items/42/processed/x.png",
		});

		expect(opArgs("eq")).toEqual([["image_id", 77]]);
		expect(opArgs("insert")).toEqual([]);
	});

	it("skips the lookup entirely when an imageId is supplied", async () => {
		results.base_item_images = { data: { image_id: 1 }, error: null };

		await setBaseItemImagePath({
			baseItemId: 42,
			imageId: 77,
			processedPath: "p.png",
		});

		expect(opArgs("select")).toEqual([]);
	});

	it("falls back to the item's first image when no imageId is given", async () => {
		results.base_item_images = { data: { image_id: 5 }, error: null };

		await setBaseItemImagePath({ baseItemId: 42, processedPath: "p.png" });

		expect(opArgs("select")).toEqual([["image_id"]]);
		expect(opArgs("eq")).toEqual([
			["base_item_id", 42],
			["image_id", 5],
		]);
	});

	it("inserts a row named after the base item when the item has none", async () => {
		results.base_item_images = { data: null, error: null };
		results.base_items = { data: { name: "Carne Asada Taco" }, error: null };

		await setBaseItemImagePath({
			baseItemId: 42,
			processedPath: "p.png",
			rawPath: "r.png",
		});

		expect(opArgs("insert")).toEqual([
			[
				{
					base_item_id: 42,
					alias: "Carne Asada Taco",
					processed_path: "p.png",
					raw_path: "r.png",
				},
			],
		]);
	});

	it("leaves raw_path alone on update when the raw copy failed", async () => {
		results.base_item_images = { data: { image_id: 5 }, error: null };

		await setBaseItemImagePath({ baseItemId: 42, processedPath: "p.png" });

		expect(opArgs("update")).toEqual([[{ processed_path: "p.png" }]]);
	});

	it("throws when the write fails so pg-boss retries the job", async () => {
		results.base_item_images = { data: { image_id: 5 }, error: new Error("nope") };

		await expect(
			setBaseItemImagePath({ baseItemId: 42, processedPath: "p.png" }),
		).rejects.toThrow("nope");
	});
});
