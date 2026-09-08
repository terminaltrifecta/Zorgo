import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import type { Order } from "../../universal";
import { OrderRescheduledEmail } from "./order-rescheduled";

const order = {
	order_id: 1001,
	customer: { first_name: "Jane", last_name: "Smith" },
	location_name: "Downtown",
	items: [],
} as unknown as Order;

const baseProps = {
	franchiseName: "Zestia",
	primaryColor: "#e85d26",
	orderUrl: "https://gozestia.com/order/1001?token=tok",
	order,
	oldTime: new Date("2026-07-04T18:00:00Z").toISOString(),
	newTime: new Date("2026-07-04T18:15:00Z").toISOString(),
};

describe("OrderRescheduledEmail", () => {
	it("links to the order the caller passed", async () => {
		const html = await render(OrderRescheduledEmail(baseProps));
		expect(html).toContain(baseProps.orderUrl);
	});

	it("shows both the previous and new time", async () => {
		const html = await render(OrderRescheduledEmail(baseProps));
		expect(html).toContain("Previous Time");
		expect(html).toContain("New Time");
	});

	it("omits the CTA when there is no order url", async () => {
		const html = await render(OrderRescheduledEmail({ ...baseProps, orderUrl: undefined }));
		expect(html).not.toContain("View Your Order");
	});
});
