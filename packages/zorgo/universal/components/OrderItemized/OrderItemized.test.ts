import { describe, expect, it } from "vitest";
import type { Order } from "../../interfaces";
import type { ItemizedAddOn, ItemizedLine } from "../../utils/priceUtils";
import {
	ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES,
	OrderItemized,
	formatAddOnPrice,
	formatCateringLineLabel,
	mergeOrderItemizedItemClasses,
} from "./OrderItemized";

/** Walks a React element tree collecting every string leaf, mirroring cateringPdf.test.ts's
 *  collectText — lets a test assert on rendered text without a DOM renderer. */
function collectText(node: unknown, acc: string[] = []): string[] {
	if (node == null || typeof node === "boolean") return acc;
	if (typeof node === "string" || typeof node === "number") {
		acc.push(String(node));
		return acc;
	}
	if (Array.isArray(node)) {
		for (const n of node) collectText(n, acc);
		return acc;
	}
	if (typeof node === "object" && node !== null && "props" in node) {
		collectText((node as { props?: { children?: unknown } }).props?.children, acc);
	}
	return acc;
}

const cateringOrder: Order = {
	order_id: 42,
	customer: { first_name: "Jane", last_name: "Smith", phone: "5551234567", email: "jane@example.com" },
	location_id: 1,
	method_id: 2,
	type_id: 1,
	is_catering: true,
	time_placed: new Date("2026-08-01T00:00:00Z"),
	order_status: 1,
	charges: [],
	items: [
		{
			order_item_id: 1,
			item_id: 10,
			name: "Gyro Bar",
			quantity: 50,
			price: 1135,
			per_person: true,
			selections: [
				{
					rule_id: 1,
					group_name: "Proteins",
					selections: [{ type: "component", id: 1, name: "Chicken", quantity: 1, upcharge: 150 }],
				},
			],
		},
	],
} as unknown as Order;

function line(overrides: Partial<ItemizedLine> = {}): ItemizedLine {
	return { name: "Gyro Bar", quantity: 40, basePrice: 1135, unitPrice: 1285, lineTotal: 51400, addOns: [], ...overrides };
}

function addOn(overrides: Partial<ItemizedAddOn> = {}): ItemizedAddOn {
	return { name: "Steak", groupName: "Proteins", upcharge: 150, ...overrides };
}

describe("formatCateringLineLabel", () => {
	it("renders guests × unit rate, not ×N", () => {
		expect(formatCateringLineLabel(line())).toBe("40 guests × $12.85/person");
	});
});

describe("formatAddOnPrice", () => {
	it("renders 'included' for a zero upcharge", () => {
		expect(formatAddOnPrice(addOn({ upcharge: 0 }))).toBe("included");
	});

	it("renders the upcharge for a non-zero amount", () => {
		expect(formatAddOnPrice(addOn({ upcharge: 150 }))).toBe("+$1.50");
	});

	it("suffixes /person only for a per-person line", () => {
		expect(formatAddOnPrice(addOn({ upcharge: 150 }), true)).toBe("+$1.50/person");
		expect(formatAddOnPrice(addOn({ upcharge: 150 }), false)).toBe("+$1.50");
	});
});

describe("mergeOrderItemizedItemClasses", () => {
	it("keeps every default when no overrides are passed", () => {
		expect(mergeOrderItemizedItemClasses()).toEqual(ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES);
	});

	it("replaces an overridden slot outright rather than appending to it", () => {
		const merged = mergeOrderItemizedItemClasses({ lineName: "text-brand-500" });
		expect(merged.lineName).toBe("text-brand-500");
		expect(merged.root).toBe(ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES.root);
	});

	it("keeps the default for a slot left undefined in the overrides object", () => {
		const merged = mergeOrderItemizedItemClasses({ lineName: undefined });
		expect(merged.lineName).toBe(ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES.lineName);
	});
});

describe("OrderItemized", () => {
	it("shows the per-person Base Price ahead of its add-ons, and drops the Subtotal row", () => {
		const text = collectText(OrderItemized({ order: cateringOrder }));
		expect(text).toContain("Base Price");
		expect(text).toContain("$11.35/person");
		expect(text.indexOf("Base Price")).toBeLessThan(text.indexOf("Chicken"));
		expect(text).not.toContain("Subtotal");
	});

	it("shows a discount parenthesized rather than with a minus sign", () => {
		const discountedOrder = {
			...cateringOrder,
			charges: [
				{ charge_status: 1, subtotal: 50000, tax: 0, discount: 500, service_fee: 0, total: 49500 },
			],
		} as unknown as Order;
		const text = collectText(OrderItemized({ order: discountedOrder }));
		expect(text).toContain("($5.00)");
		expect(text).not.toContain("-$5.00");
	});

	it("drops a selection the customer didn't pick (quantity 0) instead of showing it as included", () => {
		const orderWithUnpicked = {
			...cateringOrder,
			items: [
				{
					...cateringOrder.items[0],
					selections: [
						{
							rule_id: 1,
							group_name: "Proteins",
							selections: [
								{ type: "component", id: 1, name: "Chicken", quantity: 1, upcharge: 150 },
								{ type: "component", id: 2, name: "Steak", quantity: 0, upcharge: 300 },
							],
						},
					],
				},
			],
		} as unknown as Order;
		const text = collectText(OrderItemized({ order: orderWithUnpicked }));
		expect(text).toContain("Chicken");
		expect(text).not.toContain("Steak");
	});

	it("groups selections under a portion section heading with its glyph, for a portioned item", () => {
		const portionedOrder: Order = {
			...cateringOrder,
			items: [
				{
					order_item_id: 2,
					item_id: 20,
					name: "Half & Half Pizza",
					quantity: 1,
					price: 1500,
					portion_scheme: { geometry: "radial", min_divisions: 1, max_divisions: 2 },
					selections: [
						{
							rule_id: 1,
							group_name: "Toppings",
							selections: [
								{ type: "component", id: 1, name: "Pepperoni", quantity: 1, upcharge: 100, portion: "1/2" },
							],
						},
					],
				},
			],
		} as unknown as Order;
		const text = collectText(OrderItemized({ order: portionedOrder }));
		expect(text).toContain("Pepperoni");
		expect(text.some((t) => t.includes("Section 1 of 2") || t.includes("◐"))).toBe(true);
	});

	it("renders a translated item name (e.g. Arabic) alongside the English name", () => {
		const translatedOrder = {
			...cateringOrder,
			items: [{ ...cateringOrder.items[0], name_translations: { ar: "جايرو بار" } }],
		} as unknown as Order;
		const text = collectText(OrderItemized({ order: translatedOrder }));
		expect(text).toContain("جايرو بار");
	});
});
