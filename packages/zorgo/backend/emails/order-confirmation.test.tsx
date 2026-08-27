import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import type { Order } from "../../universal";
import { OrderConfirmationEmail } from "./order-confirmation";

const order = {
	order_id: 1001,
	customer: { first_name: "Jane", last_name: "Smith" },
	time_placed: new Date("2026-07-04T18:00:00").toISOString(),
	items: [
		{ item_id: "1", name: "Taco Platter", quantity: 2, price: 1200, status: "active" },
	],
} as unknown as Order;

const baseProps = {
	order,
	restaurant: { name: "Zestia", locationName: "Downtown" },
	franchiseName: "Zestia",
	primaryColor: "#e85d26",
	subtotal: 2400,
	tax: 240,
	total: 2640,
	orderNumber: "1001",
	orderUrl: "https://gozestia.com/order/1001?token=tok",
};

describe("OrderConfirmationEmail", () => {
	it("applies the franchise name and brand color through the shared layout", async () => {
		const html = await render(OrderConfirmationEmail(baseProps));
		expect(html).toContain("Zestia");
		expect(html).toContain("#e85d26");
	});

	it("formats subtotal, tax, and total as dollars", async () => {
		const html = await render(OrderConfirmationEmail(baseProps));
		expect(html).toContain("$24.00");
		expect(html).toContain("$2.40");
		expect(html).toContain("$26.40");
	});

	it("includes tip only when present", async () => {
		const withTip = await render(OrderConfirmationEmail({ ...baseProps, tip: 500 }));
		expect(withTip).toContain("$5.00");

		const withoutTip = await render(OrderConfirmationEmail(baseProps));
		expect(withoutTip).not.toContain("Tip");
	});

	it("shows item quantity and line total", async () => {
		const html = await render(OrderConfirmationEmail(baseProps));
		expect(html).toMatch(/2<!-- -->? ?x/);
		expect(html).toContain("Taco Platter");
		expect(html).toContain("$24.00");
	});

	it("links to the order the caller passed", async () => {
		const html = await render(OrderConfirmationEmail(baseProps));
		expect(html).toContain(baseProps.orderUrl);
	});
});
