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
