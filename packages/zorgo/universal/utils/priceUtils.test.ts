import { describe, expect, it } from "vitest";
import type { ItemVariant, Order, OrderItem, PortionScheme, Promotion, Rule } from "../interfaces";
import { PriceError, calculateBulkDiscount, calculateCharges, calculateItemPrice, calculatePromoDiscount, itemizeOrder, priceOrderItems } from "./priceUtils";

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

// CRUST offers item 3 as a pick; item 3 carries a rule of its own — "choose a
// pita chip flavor, then its dip" is the real-world shape this exercises.
const CRUST_FLAVOR: Rule = {
	rule_id: 20,
	group_name: "Crust Flavor",
	min_selection: 0,
	included_quantity: 1,
	is_portionable: false,
	components: [{ component_id: 40, name: "Garlic Butter", quantity: 1, upcharge_price: 50 }],
};

const THIN_CRUST: ItemVariant = { item_id: 3, base_item_id: 51, name: "Thin", price: 200, rules: [CRUST_FLAVOR] };

describe("priceOrderItems — a rule's own item can carry a nested rule", () => {
	it("prices a selection against a rule that lives on a picked item, not the ordered item", () => {
		const nested = item([], {
			selections: [
				{
					rule_id: 20,
					group_name: "Crust Flavor",
					selections: [{ type: "component", id: 40, quantity: 1, name: "", upcharge: 999 }],
				},
			],
		} as Partial<OrderItem>);

		const out = priceOrderItems([nested], menu(PIZZA, THIN_CRUST));
		// included_quantity 1, one pick: absorbed, same as any other included slot.
		expect(charged(out)).toEqual([0]);
	});

	it("still rejects a rule that isn't reachable from the ordered item at all", () => {
		const orphan = item([], {
			selections: [{ rule_id: 20, group_name: "Crust Flavor", selections: [] }],
		} as Partial<OrderItem>);

		// THIN_CRUST omitted: nothing on the ordered item's own rules offers it.
		expect(() => priceOrderItems([orphan], menu(PIZZA))).toThrow(PriceError);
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

	// The catering page quotes a per-person price before anyone has an order, so
	// it runs the curve itself (PricePreview) while this function runs it again on
	// the real charge. Two call sites, one number: if they drift, a customer is
	// quoted one price and billed another. The only allowed gap is rounding — the
	// preview rounds each person, this floors the whole order.
	it("charges what the per-person preview quotes", () => {
		const perPersonCents = 1135;
		for (const guests of [10, 35, 70, 140]) {
			const previewPerPerson = Math.round(
				calculateBulkDiscount(perPersonCents, guests, GYRO_BAR_PROMO.discount_value / 100, GYRO_BAR_PROMO.min_purchase_quantity!),
			);
			const previewSaving = (perPersonCents - previewPerPerson) * guests;

			const order = gyroBarOrder({ is_catering: true });
			order.items[0]!.quantity = guests;
			order.items[0]!.price = perPersonCents;
			const charged = calculatePromoDiscount(GYRO_BAR_PROMO, order, new Date());

			expect(Math.abs(charged - previewSaving)).toBeLessThanOrEqual(guests);
		}
	});

	// ...and it is worth showing: at the configured threshold this is real money,
	// so a preview that silently leaves it out is not a rounding detail.
	it("is worth showing to the customer at the configured threshold", () => {
		const order = gyroBarOrder({ is_catering: true });
		expect(calculatePromoDiscount(GYRO_BAR_PROMO, order, new Date())).toBeGreaterThan(5000);
	});

	// The same promo made order-wide: any catering main counts toward the headcount
	// and the rate comes off the whole cart, extras included.
	it("order-wide: sizes by per-person headcount, discounts the whole cart", () => {
		const promo = { ...GYRO_BAR_PROMO, discount_target_type: null, discount_target_ids: null };
		const bar = (base_item_id: number, quantity: number) =>
			({ item_id: base_item_id, base_item_id, category_id: 231, quantity, price: 1000, per_person: true, is_catering: true }) as OrderItem;
		const cookies = { item_id: 741, base_item_id: 645, category_id: 231, quantity: 200, price: 199, per_person: false } as OrderItem;
		const order = (items: OrderItem[]) => ({ method_id: 1, location_id: 1, is_catering: true, items }) as Order;

		const rate = 1 - calculateBulkDiscount(1, 70, 0.1, 70);
		const bars = order([bar(348, 40), bar(900, 30)]);
		expect(calculatePromoDiscount(promo, bars, new Date())).toBe(Math.floor(70_000 * rate));

		// 200 cookies don't push the rate up, but they are discounted at it.
		const withCookies = order([bar(348, 40), bar(900, 30), cookies]);
		expect(calculatePromoDiscount(promo, withCookies, new Date())).toBe(Math.floor((70_000 + 39_800) * rate));

		// No mains, no headcount, no discount.
		expect(calculatePromoDiscount(promo, order([cookies]), new Date())).toBe(0);
	});
});

describe("itemizeOrder", () => {
	// A catering cart: one per-guest line with two pick groups, plus an add-on.
	const cateringOrder = (): Order =>
		({
			method_id: 2,
			location_id: 1,
			is_catering: true,
			items: [
				{
					item_id: 386,
					name: "Gyro Bar",
					quantity: 40,
					price: 1135,
					per_person: true,
					selections: [
						{
							rule_id: 1,
							group_name: "Proteins",
							selections: [
								{ type: "item", id: 11, quantity: 1, name: "Chicken", upcharge: 0 },
								{ type: "item", id: 12, quantity: 1, name: "Steak", upcharge: 150 },
							],
						},
						{
							rule_id: 2,
							group_name: "Sides",
							selections: [{ type: "item", id: 21, quantity: 1, name: "Rice", upcharge: 0 }],
						},
					],
				},
				{ item_id: 500, name: "Baklava Tray", quantity: 2, price: 4000, per_person: false },
			],
		}) as Order;

	// Same shape, no catering flags — items at the root of the cart.
	const standardOrder = (): Order =>
		({
			method_id: 2,
			location_id: 1,
			items: [
				{
					item_id: 99,
					name: '14" Pizza',
					quantity: 2,
					price: 1200,
					selections: [
						{
							rule_id: 7,
							group_name: "Toppings",
							selections: [
								{ type: "component", id: 12, quantity: 1, name: "Pepperoni", upcharge: 0 },
								{ type: "component", id: 13, quantity: 1, name: "Sausage", upcharge: 100 },
							],
						},
					],
				},
				{ item_id: 200, name: "Garlic Knots", quantity: 1, price: 599 },
			],
		}) as Order;

	it("prices a catering line per guest and its add-on flat", () => {
		const { lines } = itemizeOrder(cateringOrder());

		expect(lines[0]).toMatchObject({
			name: "Gyro Bar",
			quantity: 40,
			unitPrice: 1285, // 1135 + 150 steak upcharge
			lineTotal: 51400,
			perPerson: true,
		});
		expect(lines[0]!.addOns).toEqual([
			{ name: "Chicken", groupName: "Proteins", upcharge: 0 },
			{ name: "Steak", groupName: "Proteins", upcharge: 150 },
			{ name: "Rice", groupName: "Sides", upcharge: 0 },
		]);
		expect(lines[1]).toMatchObject({ name: "Baklava Tray", lineTotal: 8000, perPerson: false, addOns: [] });
	});

	it("prices a standard multi-item cart the same way, with no per-person label", () => {
		const { lines } = itemizeOrder(standardOrder());

		expect(lines.map((l) => l.lineTotal)).toEqual([2600, 599]); // (1200 + 100) x 2
		expect(lines[0]!.unitPrice).toBe(1300);
		expect(lines[0]!.perPerson).toBeUndefined();
		expect(lines[0]!.addOns).toHaveLength(2);
	});

	it("leaves a removed line off the receipt", () => {
		const order = standardOrder();
		order.items[1]!.status = "removed";
		const { lines, subtotal } = itemizeOrder(order);

		expect(lines).toHaveLength(1);
		expect(subtotal).toBe(2600);
	});

	// The whole point: a receipt whose lines don't add up to the subtotal it prints
	// is a receipt the customer can't check, and calculateCharges owns the subtotal.
	// Only holds for an un-charged cart — a settled order prices from its charges,
	// which can drift from Σ lineTotal if the menu moved after the order was placed.
	it("adds up: sum of the lines is the subtotal, for either shape (un-charged cart)", () => {
		for (const order of [cateringOrder(), standardOrder()]) {
			const itemized = itemizeOrder(order);
			const summed = itemized.lines.reduce((sum, line) => sum + line.lineTotal, 0);
			expect(summed).toBe(itemized.subtotal);
		}
	});

	it("reports the charges calculateCharges reports, plus the tip", () => {
		const order = cateringOrder();
		const charges = calculateCharges(order);
		const itemized = itemizeOrder(order, undefined, 500);

		expect(itemized).toMatchObject({
			subtotal: charges.subtotal,
			discount: charges.discount,
			tax: charges.tax,
			serviceFee: charges.service_fee,
			tip: 500,
			total: charges.total + 500,
		});
	});

	it("prefers a settled charge over a live reprice, even when the menu moved since", () => {
		const order = standardOrder();
		// What Stripe actually took, deliberately different from what re-pricing the
		// current items would produce (2600 + 599 = 3199 subtotal, per the test above).
		order.charges = [
			{
				subtotal: 3000,
				tax: 180,
				service_fee: 60,
				discount: 0,
				total: 3240,
				charge_status: 1,
			},
		] as Order["charges"];

		const itemized = itemizeOrder(order);

		expect(itemized).toMatchObject({
			subtotal: 3000,
			tax: 180,
			serviceFee: 60,
			discount: 0,
			total: 3240,
		});
	});

	it("ignores a pending/failed charge and falls back to a live reprice", () => {
		const order = standardOrder();
		order.charges = [
			{ subtotal: 1, tax: 1, service_fee: 1, discount: 0, total: 3, charge_status: 2 },
		] as Order["charges"];

		const itemized = itemizeOrder(order);

		expect(itemized.subtotal).toBe(3199); // 2600 + 599, recomputed
	});

	it("a stored discount survives with no promotion argument, once settled", () => {
		const order = standardOrder();
		order.charges = [
			{
				subtotal: 3199,
				tax: 150,
				service_fee: 0,
				discount: 500,
				total: 2849,
				charge_status: 1,
			},
		] as Order["charges"];

		const itemized = itemizeOrder(order);

		expect(itemized.discount).toBe(500);
		expect(itemized.total).toBe(2849);
	});
});
