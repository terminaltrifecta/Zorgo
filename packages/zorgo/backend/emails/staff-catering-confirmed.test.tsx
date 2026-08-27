import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import type { Order } from "../../universal";
import { StaffCateringConfirmedEmail } from "./staff-catering-confirmed";

const order = {
	order_id: 1001,
	customer: { first_name: "Jane", last_name: "Smith" },
	location_name: "Downtown",
	items: [],
} as unknown as Order;

describe("StaffCateringConfirmedEmail", () => {
	it("applies the franchise name and brand color", async () => {
		const html = await render(
			StaffCateringConfirmedEmail({
				franchiseName: "Zestia",
				primaryColor: "#e85d26",
				orderUrl: "https://gozestia.com/order/1001?token=tok",
				order,
			}),
		);
		expect(html).toContain("Zestia");
		expect(html).toContain("#e85d26");
	});

	it("names the order and location in the body", async () => {
		const html = await render(
			StaffCateringConfirmedEmail({
				franchiseName: "Zestia",
				primaryColor: "#e85d26",
				orderUrl: "https://gozestia.com/order/1001?token=tok",
				order,
			}),
		);
		expect(html).toContain("#1001");
		expect(html).toContain("Downtown");
	});

	// react-email escapes JSX children by default — this is the property that let trigger.ts
	// drop its own escapeHtml call once the raw <p> string became a real template.
	it("escapes a location name that carries markup", async () => {
		const html = await render(
			StaffCateringConfirmedEmail({
				franchiseName: "Zestia",
				primaryColor: "#e85d26",
				orderUrl: "https://gozestia.com/order/1001?token=tok",
				order: { ...order, location_name: `Downtown</strong><a href="https://evil.com">x</a>` } as Order,
			}),
		);
		expect(html).not.toContain('<a href="https://evil.com">');
		expect(html).toContain("&lt;a href=");
	});

	it("links to the order the caller passed", async () => {
		const html = await render(
			StaffCateringConfirmedEmail({
				franchiseName: "Zestia",
				primaryColor: "#e85d26",
				orderUrl: "https://gozestia.com/order/1001?token=tok",
				order,
			}),
		);
		expect(html).toContain("https://gozestia.com/order/1001?token=tok");
	});
});
