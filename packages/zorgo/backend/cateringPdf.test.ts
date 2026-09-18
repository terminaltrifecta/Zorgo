import { describe, expect, it } from "vitest";
import type { Franchise, Order, OrderComponent, OrderItem } from "../universal";
import { buildOrderPdfDocument, ORDER_PDF_BRIEF, ORDER_PDF_RECEIPT } from "./cateringPdf";

/** Walks a react-pdf element tree collecting every string leaf, so a test can assert on
 *  section headings without invoking @react-pdf/renderer's actual PDF renderer. */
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

const order: Order = {
	order_id: 42,
	customer: { first_name: "Jane", last_name: "Smith", phone: "5551234567", email: "jane@example.com" },
	location_id: 1,
	location_name: "Warren",
	method_id: 2,
	type_id: 1,
	is_catering: true,
	time_placed: new Date("2026-08-01T00:00:00Z"),
	time_requested: new Date("2026-08-10T18:00:00Z").toISOString(),
	order_status: 1,
	charges: [],
	items: [
		{
			order_item_id: 1,
			item_id: 10,
			name: "Catering Package",
			quantity: 50,
			price: 1000,
			per_person: true,
			selections: [
				{
					rule_id: 1,
					group_name: "Proteins",
					selections: [{ type: "component", id: 1, name: "Chicken", quantity: 1, upcharge: 150 }],
				},
			],
		} as OrderItem,
	],
} as unknown as Order;

const franchise = { name: "Zestia" } as Franchise;
const components: OrderComponent[] = [
	{ id: 1, name: "Chicken", quantity_servings: 50 } as unknown as OrderComponent,
];

describe("buildOrderPdfDocument", () => {
	it("ORDER_PDF_BRIEF renders every section, with the item breakdown folded into Pricing", async () => {
		const text = collectText(
			await buildOrderPdfDocument(order, franchise, { components, sections: ORDER_PDF_BRIEF }),
		);
		expect(text).toContain("Event Details");
		expect(text).toContain("Components");
		expect(text).toContain("Pricing");
		expect(text).toContain("Chicken");
		expect(text.indexOf("Guests")).toBeGreaterThan(text.indexOf("Event Details"));
		expect(text[text.indexOf("Guests") + 1]).toBe("50");
		expect(text.indexOf("Event Details")).toBeLessThan(text.indexOf("Components"));
		expect(text.indexOf("Components")).toBeLessThan(text.indexOf("Pricing"));
	});

	it("ORDER_PDF_RECEIPT omits the staff contact block and the kitchen component table", async () => {
		const text = collectText(
			await buildOrderPdfDocument(order, franchise, { components, sections: ORDER_PDF_RECEIPT }),
		);
		expect(text).not.toContain("Event Details");
		expect(text).not.toContain("Components");
		expect(text).toContain("Pricing");
		expect(text).toContain("Chicken");
	});

	it("defaults to ORDER_PDF_BRIEF when no sections are given", async () => {
		const text = collectText(await buildOrderPdfDocument(order, franchise, { components }));
		expect(text).toContain("Event Details");
		expect(text).toContain("Components");
	});

	it("drops each item's add-on lines and Base Price when sections.addOns is off, keeping the item line", async () => {
		const text = collectText(
			await buildOrderPdfDocument(order, franchise, { components, sections: { ...ORDER_PDF_RECEIPT, addOns: false } }),
		);
		expect(text).toContain("Catering Package");
		expect(text).not.toContain("Chicken");
		expect(text).not.toContain("Base Price");
	});

	it("shows the per-person Base Price for a catering line, ahead of its add-ons", async () => {
		const text = collectText(
			await buildOrderPdfDocument(order, franchise, { components, sections: ORDER_PDF_RECEIPT }),
		);
		expect(text).toContain("Base Price");
		expect(text).toContain("$10.00/person");
		expect(text.indexOf("Base Price")).toBeLessThan(text.indexOf("Chicken"));
	});

	it("shows CATERING ORDER in the header for a catering order, and omits it otherwise", async () => {
		const cateringText = collectText(
			await buildOrderPdfDocument(order, franchise, { components, sections: ORDER_PDF_RECEIPT }),
		);
		expect(cateringText.some((t) => t.includes("CATERING ORDER"))).toBe(true);

		const nonCateringOrder = { ...order, is_catering: false } as Order;
		const nonCateringText = collectText(
			await buildOrderPdfDocument(nonCateringOrder, franchise, { components, sections: ORDER_PDF_RECEIPT }),
		);
		expect(nonCateringText.some((t) => t.includes("CATERING ORDER"))).toBe(false);
	});

	it("shows a discount parenthesized rather than with a minus sign", async () => {
		const discountedOrder = {
			...order,
			charges: [
				{ charge_status: 1, subtotal: 50000, tax: 0, discount: 500, service_fee: 0, total: 49500 },
			],
		} as unknown as Order;
		const text = collectText(
			await buildOrderPdfDocument(discountedOrder, franchise, { components, sections: ORDER_PDF_BRIEF }),
		);
		expect(text).toContain("($5.00)");
		expect(text).not.toContain("-$5.00");
	});

	it("includes both the placed date and the requested date in the header", async () => {
		const text = collectText(
			await buildOrderPdfDocument(order, franchise, { components, sections: ORDER_PDF_RECEIPT }),
		);
		const meta = text.find((t) => t.startsWith("Placed"));
		expect(meta).toContain("Placed");
		expect(meta).toContain("For");
	});
});
