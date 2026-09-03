import { describe, expect, it } from "vitest";
import type { Order, OrderItem } from "../interfaces";
import { buildOrderUrl, getComponentDisplayQuantity, getOrderComponentBreakdown, isCateringOrder } from "./cateringUtils";

describe("buildOrderUrl", () => {
	it("builds an order URL carrying the token", () => {
		expect(buildOrderUrl("https://gozestia.com", 1001, "tok")).toBe(
			"https://gozestia.com/order/1001?token=tok",
		);
	});

	it("percent-encodes the token", () => {
		expect(buildOrderUrl("https://gozestia.com", 1001, "a b/c")).toBe(
			"https://gozestia.com/order/1001?token=a%20b%2Fc",
		);
	});

	it("fails loudly on a missing baseUrl instead of emitting a relative URL", () => {
		expect(() => buildOrderUrl("", 1001, "tok")).toThrow(/ZORGO_SITE_URL/);
	});
});

const order = (items: OrderItem[]): Order => ({ items }) as Order;

// ZOR-396: an order is catering purely by whether an item's base_item_id sits in a
// catering category — per_person only shapes pricing (headcount vs. flat), it must
// never gate classification. The bug this guards was a flat-priced sibling (a la
// carte tray, per_person: false) silently skipping the catering flow entirely.
describe("isCateringOrder", () => {
	const cateringBaseItemIds = [348, 499, 501]; // Gyro Bar (per_person: true) + two siblings

	it("classifies catering via the per_person: true anchor item", () => {
		const item = { base_item_id: 348, per_person: true } as OrderItem;
		expect(isCateringOrder(order([item]), cateringBaseItemIds)).toBe(true);
	});

	it("classifies catering via a per_person: false sibling alone — the actual regression", () => {
		const item = { base_item_id: 499, per_person: false } as OrderItem;
		expect(isCateringOrder(order([item]), cateringBaseItemIds)).toBe(true);
	});

	it("classifies catering via a per_person: null sibling alone", () => {
		const item = { base_item_id: 501, per_person: null } as OrderItem;
		expect(isCateringOrder(order([item]), cateringBaseItemIds)).toBe(true);
	});

	it("is not catering when no item's base_item_id is in the catering set, regardless of per_person", () => {
		const items = [
			{ base_item_id: 1, per_person: true } as OrderItem,
			{ base_item_id: 2, per_person: false } as OrderItem,
		];
		expect(isCateringOrder(order(items), cateringBaseItemIds)).toBe(false);
	});

	it("is catering if any one item matches, alongside otherwise-regular items", () => {
		const items = [
			{ base_item_id: 1, per_person: undefined } as OrderItem,
			{ base_item_id: 499, per_person: false } as OrderItem,
		];
		expect(isCateringOrder(order(items), cateringBaseItemIds)).toBe(true);
	});
});

const gyroBar = (selections: OrderItem["selections"]): OrderItem =>
	({
		item_id: 386,
		base_item_id: 348,
		name: "Gyro Bar",
		quantity: 20,
		price: 1135,
		category_id: 1,
		selections,
	}) as OrderItem;

describe("getOrderComponentBreakdown — component naming and per-line scoping", () => {
	it("prefixes a base-recipe component's name with its owning item", () => {
		const item = { ...gyroBar(undefined), components: [{ id: 900, name: "Tomatoes", component_type_id: 1, serving_weight: 5, measurement_type: "weight", quantity_servings: 1 }] };
		const [tomatoes] = getOrderComponentBreakdown(order([item]));
		expect(tomatoes!.name).toBe("Gyro Bar: Tomatoes");
	});

	// Two separate order lines for the same menu item must never blend their ingredient
	// totals into one row, even though the row would print an identical parent name.
	it("keeps the same base component on two different order lines as two separate rows", () => {
		const tomatoes = { id: 900, name: "Tomatoes", component_type_id: 1, serving_weight: 5, measurement_type: "weight" as const, quantity_servings: 1 };
		const line1 = { ...gyroBar(undefined), item_id: 3, quantity: 20, components: [tomatoes] };
		const line2 = { ...gyroBar(undefined), item_id: 4, quantity: 10, components: [tomatoes] };

		const breakdown = getOrderComponentBreakdown(order([line1, line2]));
		expect(breakdown).toHaveLength(2);
		expect(breakdown.map((c) => `${c.name}: ${getComponentDisplayQuantity(c)}`)).toEqual([
			"Gyro Bar: Tomatoes: 6 lb 4 oz", // 20 x 5oz
			"Gyro Bar: Tomatoes: 3 lb 2 oz", // 10 x 5oz
		]);
	});

	it("prefixes an add-on's own recipe component with the add-on's name", () => {
		const item = gyroBar([
			{
				rule_id: 445,
				group_name: "Trays",
				selections: [
					{
						type: "item",
						id: 542,
						quantity: 1,
						name: "Rice Pilaf Tray",
						upcharge: 180,
						components: [{ id: 348, name: "Rice", component_type_id: 1, serving_weight: 4, measurement_type: "weight", quantity_servings: 1 }],
					},
				],
			},
		]);
		const [rice] = getOrderComponentBreakdown(order([item]));
		expect(rice!.name).toBe("Rice Pilaf Tray: Rice");
	});

	// The add-on's recipe component shares its own name (a single-item tray) — no
	// redundant "Greek Salad Tray: Greek Salad Tray" row.
	it("collapses to just the add-on's name when its recipe component shares that name", () => {
		const item = gyroBar([
			{
				rule_id: 445,
				group_name: "Trays",
				selections: [
					{
						type: "item",
						id: 543,
						quantity: 1,
						name: "Greek Salad Tray",
						upcharge: 180,
						components: [{ id: 350, name: "Greek Salad Tray", component_type_id: 1, quantity_servings: 1 }],
					},
				],
			},
		]);
		const [salad] = getOrderComponentBreakdown(order([item]));
		expect(salad!.name).toBe("Greek Salad Tray");
	});
});

describe("getOrderComponentBreakdown — item-type add-on selections", () => {
	it("gives a selected add-on item its own recipe at the full guest count, not divided", () => {
		const item = gyroBar([
			{
				rule_id: 445,
				group_name: "Trays",
				selections: [
					{
						type: "item",
						id: 542,
						quantity: 1,
						name: "Rice Pilaf Tray",
						upcharge: 180,
						components: [
							{
								id: 348,
								name: "Rice",
								component_type_id: 1,
								serving_weight: 4,
								measurement_type: "weight",
								quantity_servings: 1,
							},
						],
					},
				],
			},
		]);

		const [rice] = getOrderComponentBreakdown(order([item]));
		expect(rice!.quantity_servings).toBe(20); // 1 serving/tray x 1 tray x 20 guests
		expect(getComponentDisplayQuantity(rice!)).toBe("5 lb"); // 20 x 4oz = 80oz
	});

	it("does not split an add-on's recipe across other add-ons in the same group", () => {
		const item = gyroBar([
			{
				rule_id: 445,
				group_name: "Trays",
				selections: [
					{
						type: "item",
						id: 542,
						quantity: 1,
						name: "Rice Pilaf Tray",
						upcharge: 180,
						components: [
							{ id: 348, name: "Rice", component_type_id: 1, serving_weight: 4, measurement_type: "weight", quantity_servings: 1 },
						],
					},
					{
						type: "item",
						id: 543,
						quantity: 1,
						name: "Greek Salad Tray",
						upcharge: 180,
						components: [
							{ id: 350, name: "Greek Salad Tray", component_type_id: 1, quantity_servings: 1 },
						],
					},
				],
			},
		]);

		const breakdown = getOrderComponentBreakdown(order([item]));
		const rice = breakdown.find((c) => c.id === 348);
		// each tray still gets the full 20 guests worth, unlike a shared component pool
		expect(rice!.quantity_servings).toBe(20);
	});

	it("ignores a removed add-on selection", () => {
		const item = gyroBar([
			{
				rule_id: 445,
				group_name: "Trays",
				selections: [
					{
						type: "item",
						id: 542,
						quantity: 1,
						name: "Rice Pilaf Tray",
						upcharge: 180,
						status: "removed",
						components: [
							{ id: 348, name: "Rice", component_type_id: 1, serving_weight: 4, measurement_type: "weight", quantity_servings: 1 },
						],
					},
				],
			},
		]);

		expect(getOrderComponentBreakdown(order([item]))).toEqual([]);
	});

	it("gives an item selection's count-type recipe (e.g. cookies) the full guest count at 1 unit/serving", () => {
		const item = gyroBar([
			{
				rule_id: 477,
				group_name: "Desserts",
				selections: [
					{
						type: "item",
						id: 741,
						quantity: 1,
						name: "Chocolate Chip Cookie",
						upcharge: 250,
						components: [
							{ id: 900, name: "Cookies", component_type_id: 1, measurement_type: "count", display_unit: "cookies", quantity_servings: 1 },
						],
					},
				],
			},
		]);

		const cookieItem = { ...item, quantity: 15 };
		const [cookies] = getOrderComponentBreakdown(order([cookieItem]));
		expect(cookies!.quantity_servings).toBe(15);
		expect(getComponentDisplayQuantity(cookies!)).toBe("15 cookies");
	});
});

describe("getOrderComponentBreakdown — component-type add-on selections", () => {
	// Order LRJ: 100 guests, pork + falafel. Falafel used to skip the split because it is
	// count-type and came out at 100 servings; the split is a property of the choice group,
	// not of how the component happens to be measured.
	it("splits a two-protein choice in half, count-type picks included", () => {
		const item = gyroBar([
			{
				rule_id: 446,
				group_name: "Protein Choice",
				selections: [
					{ type: "component", id: 338, quantity: 1, name: "Falafel", upcharge: 0, component_type_id: 1, serving_weight: 4, measurement_type: "count", display_unit: "balls" },
					{ type: "component", id: 315, quantity: 1, name: "Fire-Roasted Pork", upcharge: 0, component_type_id: 1, serving_weight: 4.4, measurement_type: "weight", display_unit: "" },
				],
			},
		]);

		const breakdown = getOrderComponentBreakdown(order([{ ...item, quantity: 100 }]));
		const falafel = breakdown.find((c) => c.id === 338);
		const pork = breakdown.find((c) => c.id === 315);

		expect(falafel!.quantity_servings).toBe(50);
		expect(getComponentDisplayQuantity(falafel!)).toBe("200 balls"); // 50 x 4 balls/serving
		expect(pork!.quantity_servings).toBe(50);
		expect(getComponentDisplayQuantity(pork!)).toBe("13 lb 12 oz"); // 50 x 4.4oz = 220oz
	});

	it("gives a lone pick the group's whole allotment", () => {
		const item = gyroBar([
			{
				rule_id: 446,
				group_name: "Protein Choice",
				selections: [
					{ type: "component", id: 338, quantity: 1, name: "Falafel", upcharge: 0, component_type_id: 1, serving_weight: 4, measurement_type: "count", display_unit: "balls" },
				],
			},
		]);

		const [falafel] = getOrderComponentBreakdown(order([{ ...item, quantity: 100 }]));
		expect(falafel!.quantity_servings).toBe(100);
		expect(getComponentDisplayQuantity(falafel!)).toBe("400 balls");
	});

	// The pita chips platter carries its own dip rule, which lands flat on the parent line.
	// Keyed by id alone it merged into the bar's spread row and the kitchen lost the split.
	it("keeps a pita-platter dip off the bar's spread row", () => {
		const item = gyroBar([
			{
				rule_id: 443,
				group_name: "Choose your spreads",
				selections: [
					{ type: "component", id: 317, quantity: 1, name: "Spicy Feta Sauce", upcharge: 0, component_type_id: 3, serving_weight: 2, measurement_type: "weight", display_unit: "" },
				],
			},
			{
				rule_id: 464,
				group_name: "Pita Chip Dip Choice",
				selections: [
					{ type: "component", id: 317, quantity: 1, name: "Spicy Feta Sauce", upcharge: 0, component_type_id: 3, serving_weight: 2, measurement_type: "weight", display_unit: "" },
				],
			},
		]);

		const breakdown = getOrderComponentBreakdown(order([item]));
		expect(breakdown.map((c) => c.name)).toEqual([
			"Gyro Bar: Spicy Feta Sauce (Choose your spreads)",
			"Gyro Bar: Spicy Feta Sauce (Pita Chip Dip Choice)",
		]);
		// each still carries its own 20 guests x 2oz, rather than one merged 5 lb row
		expect(breakdown.every((c) => getComponentDisplayQuantity(c) === "2 lb 8 oz")).toBe(true);
	});

	it("still merges and pools a component picked from the same group on two lines", () => {
		const item = gyroBar([
			{
				rule_id: 446,
				group_name: "Protein Choice",
				selections: [
					{ type: "component", id: 315, quantity: 1, name: "Fire-Roasted Pork", upcharge: 0, component_type_id: 1, serving_weight: 4.4, measurement_type: "weight", display_unit: "" },
				],
			},
		]);

		const breakdown = getOrderComponentBreakdown(order([item, { ...item, quantity: 10 }]));
		expect(breakdown).toHaveLength(1);
		expect(getComponentDisplayQuantity(breakdown[0]!)).toBe("8 lb 4 oz"); // (20 + 10) x 4.4oz
	});
});
