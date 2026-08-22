import { describe, expect, it } from "vitest";
import { customerDisplayName, emailSubject } from "./subjects";

describe("emailSubject", () => {
	it("brackets the location and appends the customer for a staff send", () => {
		expect(
			emailSubject({
				audience: "staff",
				name: "Catering Request",
				customerName: "Casey Donegan",
				location: "Warren",
			}),
		).toBe("[Warren] Catering Request - Casey Donegan");
	});

	it("omits the location bracket entirely when a staff send has none", () => {
		expect(
			emailSubject({
				audience: "staff",
				name: "Food Truck Request",
				customerName: "Casey Donegan",
				location: null,
			}),
		).toBe("Food Truck Request - Casey Donegan");
	});

	it("omits the customer suffix entirely when there isn't one", () => {
		expect(
			emailSubject({
				audience: "staff",
				name: "Catering Confirmed",
				location: "Warren",
			}),
		).toBe("[Warren] Catering Confirmed");
	});

	it("is just the component name for a customer send — no location, no franchise", () => {
		expect(
			emailSubject({
				audience: "customer",
				name: "Order Confirmation",
				customerName: "Casey Donegan",
				location: "Warren",
			}),
		).toBe("Order Confirmation");
	});
});

describe("customerDisplayName", () => {
	it("joins first and last name", () => {
		expect(customerDisplayName({ first_name: "Casey", last_name: "Donegan" })).toBe("Casey Donegan");
	});

	it("falls back to first name alone when there is no last name", () => {
		expect(customerDisplayName({ first_name: "Casey" })).toBe("Casey");
	});
});
