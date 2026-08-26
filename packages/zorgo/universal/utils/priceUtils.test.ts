import { describe, expect, it } from "vitest";
import type { ItemVariant, Order, OrderItem, PortionScheme, Promotion, Rule } from "../interfaces";
import { PriceError, calculateItemPrice, calculatePromoDiscount, priceOrderItems } from "./priceUtils";

const TOPPINGS: Rule = {
	rule_id: 7,
	group_name: "Toppings",
	min_selection: 0,
	max_selection: 5,
	included_quantity: 1,
	is_portionable: true,
	components: [
		{ component_id: 12, name: "Pepperoni", quantity: 1, upcharge_price: 175 },
		{ component_id: 13, name: "Sausage", quantity: 1, upcharge_price: 100 },
	],
};

const CRUST: Rule = {
	rule_id: 8,
	group_name: "Crust",
	min_selection: 1,
	included_quantity: 1,
	is_portionable: false,
	items: [{ item_id: 3, name: "Thin", quantity: 1, upcharge_price: 200 }],
};

const HALVES = {
	id: 1,
	franchise_id: 1,
	geometry: "radial",
	name: "Halves",
	min_divisions: 1,
	max_divisions: 2,
} satisfies PortionScheme;

/** A 14" pizza: $12.00, cuts in halves, toppings and crust. */
const PIZZA: ItemVariant = {
	item_id: 99,
	base_item_id: 50,
	name: '14"',
	price: 1200,
	portion_scheme: HALVES,
	rules: [TOPPINGS, CRUST],
};

const menu = (...overrides: Partial<ItemVariant>[]): ItemVariant[] =>
	overrides.length ? overrides.map((o) => ({ ...PIZZA, ...o })) : [PIZZA];

const item = (
	selections: Array<{ id: number; portion?: string | null; upcharge: number }>,
	overrides: Partial<OrderItem> = {},
	ruleId = 7,
): OrderItem =>
	({
		item_id: 99,
		quantity: 1,
		price: 1200,
		selections: [
			{
				rule_id: ruleId,
				group_name: "",
				selections: selections.map((s) => ({
					type: "component" as const,
					id: s.id,
					quantity: 1,
					name: "",
					upcharge: s.upcharge,
					portion: s.portion ?? null,
				})),
			},
		],
		...overrides,
	}) as OrderItem;

const charged = (items: OrderItem[]) =>
	items[0]!.selections![0]!.selections.map((s) => s.upcharge);

describe("priceOrderItems", () => {
	it("overwrites a lying client base price with the menu's", () => {
		const out = priceOrderItems([item([], { price: 1 })], menu());
		expect(out[0]!.price).toBe(1200);
	});

	it("overwrites a lying client upcharge with the rule's price", () => {
		// second topping, so past the one included slot
		const out = priceOrderItems(
			[item([{ id: 12, upcharge: 0 }, { id: 13, upcharge: 1 }])],
			menu(),
		);
		expect(charged(out)).toEqual([0, 100]);
	});

	it("charges a half topping half price, rounding up", () => {
		const out = priceOrderItems(
			[item([{ id: 13, upcharge: 0 }, { id: 12, portion: "1/2", upcharge: 5 }])],
			menu(),
		);
		expect(charged(out)).toEqual([0, 88]); // ceil(175 / 2)
	});

	it("gives a portioned topping the included slot it earned", () => {
		const out = priceOrderItems([item([{ id: 12, portion: "1/2", upcharge: 999 }])], menu());
		expect(charged(out)).toEqual([0]);
	});

	it("counts both halves of one topping as a single included slot", () => {
		const out = priceOrderItems(
			[
				item([
					{ id: 12, portion: "1/2", upcharge: 0 },
					{ id: 12, portion: "2/2", upcharge: 0 },
					{ id: 13, upcharge: 0 },
				]),
			],
			menu(),
		);
		expect(charged(out)).toEqual([0, 0, 100]);
	});

	it("rejects a cut finer than the scheme allows", () => {
		expect(() =>
			priceOrderItems([item([{ id: 12, portion: "1/12", upcharge: 15 }])], menu()),
		).toThrow(PriceError);
	});

	it("rejects a portion on a rule that cannot be split", () => {
		const crustItem = item([], {
			selections: [
				{
					rule_id: 8,
					group_name: "",
					selections: [
						{ type: "item", id: 3, quantity: 1, name: "", upcharge: 0, portion: "1/2" },
					],
				},
			],
		});
		expect(() => priceOrderItems([crustItem], menu())).toThrow(PriceError);
	});

	it("rejects a portion on a variant with no scheme", () => {
		expect(() =>
			priceOrderItems(
				[item([{ id: 12, portion: "1/2", upcharge: 0 }])],
				menu({ portion_scheme: null }),
			),
		).toThrow(PriceError);
	});

	it("rejects a rule the menu does not put on this item", () => {
		expect(() =>
			priceOrderItems([item([{ id: 12, upcharge: 0 }])], menu({ rules: [CRUST] })),
		).toThrow(PriceError);
	});

	it("rejects a malformed portion rather than pricing it as NaN", () => {
		expect(() =>
			priceOrderItems([item([{ id: 12, portion: "half", upcharge: 0 }])], menu()),
		).toThrow(PriceError);
	});

	it("rejects an option that is not on the rule", () => {
		expect(() => priceOrderItems([item([{ id: 404, upcharge: 0 }])], menu())).toThrow(
			PriceError,
		);
	});

	it("rejects an item that is not on the menu", () => {
		expect(() => priceOrderItems([item([], { item_id: 404 })], menu())).toThrow(PriceError);
	});

	it("drops an unpriceable line instead of throwing when asked", () => {
		const out = priceOrderItems(
			[item([], { item_id: 404 }), item([{ id: 13, upcharge: 0 }])],
			menu(),
			{ onUnpriceable: "drop" },
		);
		expect(out).toHaveLength(1);
		expect(charged(out)).toEqual([0]);
	});

	it("leaves an item with no selections alone", () => {
		const plain = item([], { selections: [], components: [] });
		expect(priceOrderItems([plain], menu())).toEqual([plain]);
	});
});

const CHEESE = { id: 30, name: "Cheese", component_type_id: 1, servings_per_item: 1 };

const withCheese = (
	rows: Array<{ servings: number; portion?: string | null }>,
	overrides: Partial<ItemVariant> = {},
): [OrderItem[], ItemVariant[]] => [
	[
		item([], {
			selections: [],
			components: rows.map((r) => ({
				...CHEESE,
				quantity_servings: r.servings,
				portion: r.portion ?? null,
			})),
		} as Partial<OrderItem>),
	],
	menu({ components: [CHEESE], ...overrides }),
];

const componentCharges = (items: OrderItem[]) =>
	items[0]!.components!.map((c) => c.upcharge);

// Components are recipe, not money: a rule prices its own options, so no amount
// of component fiddling moves the line total.
describe("priceOrderItems — components are free", () => {
	it("charges nothing for extra servings", () => {
		expect(componentCharges(priceOrderItems(...withCheese([{ servings: 3 }])))).toEqual([0]);
	});

	it("gives no refund for holding a component", () => {
		expect(componentCharges(priceOrderItems(...withCheese([{ servings: 0 }])))).toEqual([0]);
	});

	it("charges nothing for a portioned component", () => {
		const out = priceOrderItems(
			...withCheese([
				{ servings: 2, portion: "1/2" },
				{ servings: 1, portion: "2/2" },
			]),
		);
		expect(componentCharges(out)).toEqual([0, 0]);
	});

	it("strips a client-supplied component upcharge", () => {
		const [items, m] = withCheese([{ servings: 1 }]);
		items[0]!.components![0]!.upcharge = 5000;
		expect(componentCharges(priceOrderItems(items, m))).toEqual([0]);
		expect(calculateItemPrice(priceOrderItems(items, m)[0]!)).toBe(1200);
	});

	it("rejects a component that is not on the item", () => {
		const [items] = withCheese([{ servings: 2 }]);
		expect(() => priceOrderItems(items, menu({ components: [] }))).toThrow(PriceError);
	});

	it("prices the line from base + selections only", () => {
		const [items, m] = withCheese([{ servings: 3 }]);
		items[0]!.quantity = 2;
		expect(calculateItemPrice(priceOrderItems(items, m)[0]!)).toBe(2400);
	});
});

// Zestia's real "Gyro Bar Bulk Discount" promo (franchise 15, promo id 47):
// is_catering_only, item-targeted at the Gyro Bar (base_item_id 348), sigmoid
// bulk discount past 70 units. This must stay gated on catering, not fire for a
// walk-up order that happens to hit the quantity threshold.
describe("calculatePromoDiscount — is_catering_only gate", () => {
	const GYRO_BAR_PROMO: Promotion = {
		name: "Gyro Bar Bulk Discount",
		discount_value: 10,
		promotion_type_id: 1,
		location_id: null,
		is_automatic: true,
		promo_code: null,
		start_date: null,
		end_date: null,
		schedule_details_json: { interval: "daily" },
		min_purchase_quantity: 70,
		discount_target_type: "item",
		discount_target_ids: [348],
		is_active: true,
		is_catering_only: true,
	};

	const gyroBarOrder = (overrides: Partial<Order>): Order =>
		({
			method_id: 1,
			location_id: 1,
			items: [
				{ item_id: 386, base_item_id: 348, category_id: 231, quantity: 70, price: 1135 } as OrderItem,
			],
			...overrides,
		}) as Order;

	it("applies the bulk discount when the order is flagged catering", () => {
		const discount = calculatePromoDiscount(GYRO_BAR_PROMO, gyroBarOrder({ is_catering: true }), new Date());
		expect(discount).toBeGreaterThan(0);
	});

	it("applies the bulk discount when only the item is flagged catering", () => {
		const order = gyroBarOrder({ is_catering: false });
		order.items[0]!.is_catering = true;
		expect(calculatePromoDiscount(GYRO_BAR_PROMO, order, new Date())).toBeGreaterThan(0);
	});

	it("does not apply the bulk discount to a non-catering order, even past the quantity threshold", () => {
		const order = gyroBarOrder({ is_catering: false });
		expect(calculatePromoDiscount(GYRO_BAR_PROMO, order, new Date())).toBe(0);
	});
});
