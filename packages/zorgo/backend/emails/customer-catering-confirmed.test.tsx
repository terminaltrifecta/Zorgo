import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import type { Order } from "../../universal";
import { CustomerCateringConfirmedEmail } from "./customer-catering-confirmed";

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
};

describe("CustomerCateringConfirmedEmail", () => {
	it("links to the order the caller passed", async () => {
		const html = await render(CustomerCateringConfirmedEmail(baseProps));
		expect(html).toContain(baseProps.orderUrl);
	});

	it("labels the link as a view, not a confirm action", async () => {
		const html = await render(CustomerCateringConfirmedEmail(baseProps));
		expect(html).toContain("View Your Order");
		expect(html).not.toContain("Confirm This Order");
	});
});
