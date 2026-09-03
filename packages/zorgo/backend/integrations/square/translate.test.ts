import { describe, expect, it } from "vitest";
import type { Order } from "../../../universal/interfaces";
import { buildSquareOrder } from "./translate";

const order: Order = {
	order_id: 1,
	customer: { first_name: "Ana", last_name: "Lee" },
	location_id: 5,
	method_id: 1,
	type_id: 2,
	time_placed: new Date(),
	order_status: 6,
	items: [
		{
			item_id: 1,
			base_item_id: 1,
			name: "Taco",
			quantity: 2,
			price: 500,
			category_id: 1,
			comments: "well done",
			selections: [
				{ rule_id: 1, group_name: "Salsa", selections: [{ type: "item", id: 9, quantity: 1, upcharge: 50, name: "Verde" }] },
			],
			components: [{ id: 3, name: "No onions", quantity_servings: 0 } as any],
		},
		{ item_id: 2, base_item_id: 2, name: "Removed", quantity: 1, price: 300, category_id: 1, status: "removed" },
	],
	charges: [
		{ charge_status: 1, subtotal: 1100, tax: 66, service_fee: 20, tip: 200, discount: 0, total: 1386 },
		{ charge_status: 2, subtotal: 999, tax: 99, total: 9999 }, // pending — must be ignored
	],
} as Order;

describe("buildSquareOrder", () => {
	const body = buildSquareOrder(order, "SQ_LOC") as any;

	it("drops removed items", () => {
		expect(body.line_items).toHaveLength(1);
		expect(body.line_items[0].name).toBe("Taco");
		expect(body.line_items[0].note).toBe("well done");
	});

	it("folds a chosen selection's upcharge into the line item's base price", () => {
		expect(body.line_items[0].base_price_money.amount).toBe(550); // 500 base + 50 Verde upcharge
	});

	it("rides removals as free labels", () => {
		const mods = body.line_items[0].modifiers;
		expect(mods).toContainEqual({ name: "No onions", base_price_money: { amount: 0, currency: "USD" } });
	});

	// Square rejects the entire order when any ad-hoc modifier omits the field.
	it("gives every modifier a numeric amount", () => {
		for (const li of body.line_items)
			for (const m of li.modifiers ?? [])
				expect(typeof m.base_price_money?.amount, `modifier "${m.name}"`).toBe("number");
	});

	it("pulls money only from settled charges (pending ignored)", () => {
		const names = body.service_charges.map((c: any) => `${c.name}:${c.amount_money.amount}`);
		expect(names).toEqual(["Tax:66", "Service fee:20", "Tip:200"]);
		expect(body.discounts).toBeUndefined(); // discount was 0
	});

	// A catering order confirmed after its requested time keeps the event time —
	// firing it ASAP would put a Saturday order on today's kitchen queue.
	it("keeps a past requested time scheduled", () => {
		const late = buildSquareOrder(
			{ ...order, time_requested: new Date(Date.now() - 3_600_000).toISOString() } as Order,
			"SQ_LOC",
		) as any;
		expect(late.fulfillments[0].pickup_details.schedule_type).toBe("SCHEDULED");
	});

	it("Square's total (fixed sums) equals what Stripe collected", () => {
		const lines = body.line_items.reduce(
			(s: number, li: any) =>
				s + (li.base_price_money.amount + (li.modifiers ?? []).reduce((m: number, x: any) => m + (x.base_price_money?.amount ?? 0), 0)) * Number(li.quantity),
			0,
		);
		const svc = body.service_charges.reduce((s: number, c: any) => s + c.amount_money.amount, 0);
		expect(lines + svc).toBe(1386); // aggregated settled charge total
	});
});

// Real numbers from Zestia's first production test push (order #BUT, Sep 2): a
// 10x catering bar with a chosen protein pick and an always-included side.
describe("buildSquareOrder — catering component breakdown", () => {
	const cateringOrder: Order = {
		order_id: 2,
		customer: { first_name: "Priya", last_name: "K" },
		location_id: 5,
		method_id: 1,
		type_id: 2,
		time_placed: new Date(),
		order_status: 6,
		items: [
			{
				item_id: 3,
				base_item_id: 3,
				name: "Gyro bar",
				quantity: 10,
				price: 1200,
				category_id: 1,
				is_catering: true,
				selections: [
					{
						rule_id: 2,
						group_name: "Protein",
						selections: [
							{ type: "component", id: 20, quantity: 1, upcharge: 0, name: "Falafel", measurement_type: "units", serving_weight: 4, display_unit: "pieces" },
							{ type: "component", id: 21, quantity: 1, upcharge: 0, name: "Fire roasted pork", measurement_type: "units", serving_weight: 4, display_unit: "pieces" },
						],
					},
				],
				components: [{ id: 22, name: "Pita chips", quantity_servings: 1, serving_weight: 8, measurement_type: "weight" } as any],
			},
			{
				item_id: 4,
				base_item_id: 4,
				name: "Gyro bar",
				quantity: 10,
				price: 1200,
				category_id: 1,
				is_catering: true,
				selections: [
					{
						rule_id: 3,
						group_name: "Add-ons",
						selections: [
							{
								type: "item",
								id: 50,
								quantity: 1,
								upcharge: 800,
								name: "Rice Pilaf Tray",
								components: [{ id: 51, name: "Rice", quantity_servings: 0.4, serving_weight: 10, measurement_type: "weight" } as any],
							},
							{
								type: "item",
								id: 52,
								quantity: 1,
								upcharge: 600,
								name: "Greek Salad Tray",
								components: [{ id: 53, name: "Greek Salad Tray", quantity_servings: 0.05, measurement_type: "units", display_unit: "trays" } as any],
							},
						],
					},
				],
			},
		],
		charges: [{ charge_status: 1, subtotal: 12000, tax: 1503, service_fee: 375, discount: 66, total: 13812 }],
	} as Order;

	const body = buildSquareOrder(cateringOrder, "SQ_LOC") as any;
	const mods = body.line_items[0].modifiers;

	it("labels a chosen selection with its parent item and computed order-wide quantity, same as the order brief", () => {
		expect(mods).toContainEqual({ name: "Gyro bar: Falafel (Protein): 20 pieces", base_price_money: { amount: 0, currency: "USD" } });
		expect(mods).toContainEqual({ name: "Gyro bar: Fire roasted pork (Protein): 20 pieces", base_price_money: { amount: 0, currency: "USD" } });
	});

	it("surfaces an always-included base-recipe component as a $0 informational row, attributed to its item", () => {
		expect(mods).toContainEqual({ name: "Gyro bar: Pita chips: 5 lb", base_price_money: { amount: 0, currency: "USD" } });
	});

	it("sends tax, service fee and discount as separate itemized charges", () => {
		const svcNames = body.service_charges.map((c: any) => `${c.name}:${c.amount_money.amount}`);
		expect(svcNames).toEqual(["Tax:1503", "Service fee:375"]);
		expect(body.discounts).toEqual([{ name: "Discount", amount_money: { amount: 66, currency: "USD" }, scope: "ORDER" }]);
	});

	// An item-type add-on ("Rice Pilaf Tray") expands to its own recipe row, prefixed
	// by the add-on's name so the tray it came from is never dropped — same as the brief.
	it("expands an add-on tray into its recipe's ingredient row, prefixed by the add-on's own name", () => {
		const addOnMods = body.line_items[1].modifiers;
		expect(addOnMods).toContainEqual({ name: "Rice Pilaf Tray: Rice: 2 lb 8 oz", base_price_money: { amount: 0, currency: "USD" } });
	});

	// An add-on whose own recipe component shares its name still just lists that
	// one row — the brief doesn't invent an extra "Greek Salad Tray" header line.
	it("lists a single-component add-on as one row, not a header plus a breakdown row", () => {
		const addOnMods = body.line_items[1].modifiers;
		const greekRows = addOnMods.filter((m: any) => m.name.startsWith("Greek Salad Tray"));
		expect(greekRows).toEqual([{ name: "Greek Salad Tray: 0.5 trays", base_price_money: { amount: 0, currency: "USD" } }]);
	});

	it("still folds both add-ons' upcharges into the line item's base price", () => {
		expect(body.line_items[1].base_price_money.amount).toBe(2600); // 1200 base + 800 Rice Pilaf + 600 Greek Salad
	});
});
