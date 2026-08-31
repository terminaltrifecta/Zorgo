import { describe, expect, it } from "vitest";
import type { Order } from "../interfaces";
import { mapOrderItem, orderRef } from "./orderUtils";
import { getComponentDisplayQuantity } from "./cateringUtils";

describe("orderRef", () => {
	it("prefers the human-facing code", () => {
		expect(orderRef({ order_id: 42, order_code: "A42" } as Order)).toBe("A42");
	});

	it("falls back to the id as a string when there is no code", () => {
		expect(orderRef({ order_id: 42 } as Order)).toBe("42");
	});

	it("does not treat an empty code as absent — a blank code is a data bug, not a fallback", () => {
		expect(orderRef({ order_id: 42, order_code: "" } as Order)).toBe("");
	});
});

// A base component carries the same measurement fields as a selected one — ORDER_SELECT
// joins them for both. Dropping them here is invisible until a surface tries to render a
// quantity and silently falls back to "N units" (catering brief PDF, order 7378).
describe("mapOrderItem base components", () => {
	const row = (component: Record<string, unknown>) => ({
		order_item_id: 1,
		item_id: 9,
		quantity: 70,
		items: { item_id: 9, name: "Gyro Bar", price: 0, base_items: { base_item_id: 4 } },
		order_item_components: [
			{ component_id: 333, quantity_servings: 70, is_base: true, components: component },
		],
	});

	it("carries serving_weight and measurement_type through", () => {
		const [tomato] = mapOrderItem(
			row({
				id: 333,
				name: "Tomato",
				component_type_id: 1,
				serving_weight: 1.5,
				measurement_type: "weight",
				display_unit: "",
			}),
		).components!;

		expect(tomato.serving_weight).toBe(1.5);
		expect(tomato.measurement_type).toBe("weight");
		expect(getComponentDisplayQuantity(tomato)).toBe("6 lb 9 oz");
	});

	// A count is not a weight — display_unit is what stops it reading as bare "units".
	it("carries display_unit for counted components", () => {
		const [pita] = mapOrderItem(
			row({
				id: 331,
				name: "White Pita",
				component_type_id: 1,
				serving_weight: null,
				measurement_type: "count",
				display_unit: "pitas",
			}),
		).components!;

		expect(getComponentDisplayQuantity(pita)).toBe("70 pitas");
	});
});

// Without this, per-guest catering lines silently render as flat quantities on every
// PDF and receipt — ORDER_SELECT joined base_items.per_person, but mapOrderItem never
// read it onto the OrderItem, so the flag was always undefined off a real fetch.
describe("mapOrderItem per_person", () => {
	const row = (per_person: unknown) => ({
		order_item_id: 1,
		item_id: 9,
		quantity: 70,
		items: { item_id: 9, name: "Gyro Bar", price: 1135, base_items: { base_item_id: 4, per_person } },
	});

	it("carries per_person through from the joined base_items row", () => {
		expect(mapOrderItem(row(true)).per_person).toBe(true);
	});

	it("leaves per_person undefined for a non-catering item", () => {
		expect(mapOrderItem(row(null)).per_person).toBeUndefined();
	});
});

// A selected add-on carries its own recipe, and dropping it is how the catering brief
// went blank for every tray/pie/chip a customer picked (order 7501). The amount is
// per-guest, per-selection-unit — getOrderComponentBreakdown does the scaling.
describe("mapOrderItem selected-item recipes", () => {
	const TRAY = { id: 348, name: "Rice", component_type_id: 1, serving_weight: 4, measurement_type: "weight", display_unit: null };

	const row = (recipe: unknown[], quantity = 100) => ({
		order_item_id: 1,
		item_id: 9,
		quantity,
		items: { item_id: 9, name: "Gyro Bar", price: 0, base_items: { base_item_id: 348 } },
		order_item_selected_items: [
			{
				rule_id: 445,
				item_id: 542,
				quantity: 1,
				upcharge_price: 180,
				item_rules: { rule_id: 445, group_name: "Trays" },
				items: { item_id: 542, name: "Rice Pilaf Tray", item_components: recipe },
			},
		],
	});

	const selection = (recipe: unknown[], quantity = 100) =>
		mapOrderItem(row(recipe, quantity)).selections![0]!.selections[0]!;

	it("carries the recipe through as a per-guest amount", () => {
		expect(selection([{ servings_per_item: 1, components: TRAY }]).components).toEqual([
			{
				id: 348,
				name: "Rice",
				component_type_id: 1,
				serving_weight: 4,
				measurement_type: "weight",
				display_unit: undefined,
				quantity_servings: 1,
			},
		]);
	});

	// One tray per twelve guests, not one per guest: without the behaviour join a
	// hundred-guest order asks the kitchen for a hundred trays.
	it("resolves a behaviour-scaled component against the headcount", () => {
		const [tray] = selection([
			{
				servings_per_item: 1,
				components: { ...TRAY, id: 350, name: "Greek Salad Tray", measurement_type: "count", display_unit: "trays", serving_weight: null },
				component_quantity_behaviors: { headcount_threshold: 1, starting_amount: 0.5, step_size: 0.5, step_interval: 12, maximum: null },
			},
		]).components!;

		expect(tray.quantity_servings * 100).toBeCloseTo(4.5);
	});

	// An item with no recipe must not leave an empty array behind — the breakdown
	// reads presence, and a component-type selection never has one at all.
	it("leaves components undefined when the item has no recipe", () => {
		expect(selection([]).components).toBeUndefined();
	});
});
