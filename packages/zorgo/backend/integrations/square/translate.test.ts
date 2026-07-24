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
		expect(body.line_items[0].base_price_money.amount).toBe(500);
		expect(body.line_items[0].note).toBe("well done");
	});

	it("prices chosen selections at their upcharge and rides removals as free labels", () => {
		const mods = body.line_items[0].modifiers;
		expect(mods).toContainEqual({ name: "Verde", base_price_money: { amount: 50, currency: "USD" } });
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
