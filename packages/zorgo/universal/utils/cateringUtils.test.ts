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
	it("does not pool a count-type pick (falafel) across other proteins in the same group", () => {
		const item = gyroBar([
			{
				rule_id: 446,
				group_name: "Protein Choice",
				selections: [
					{ type: "component", id: 338, quantity: 1, name: "Falafel", upcharge: 0, component_type_id: 1, serving_weight: 2, measurement_type: "count", display_unit: "balls" },
					{ type: "component", id: 313, quantity: 1, name: "Traditional Gyro", upcharge: 0, component_type_id: 1, serving_weight: 4.4, measurement_type: "weight", display_unit: "" },
				],
			},
		]);

		const cateringItem = { ...item, quantity: 10 };
		const breakdown = getOrderComponentBreakdown(order([cateringItem]));
		const falafel = breakdown.find((c) => c.id === 338);
		const gyro = breakdown.find((c) => c.id === 313);

		// falafel: not pooled, full guest count, 2 balls/serving
		expect(falafel!.quantity_servings).toBe(10);
		expect(getComponentDisplayQuantity(falafel!)).toBe("20 balls");
		// gyro meat: still pools across the weight-type picks in the group
		expect(gyro!.quantity_servings).toBe(5);
	});
});
