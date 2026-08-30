import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import type { FoodTruckQuoteBody } from "../types";
import { getQuotePricing, type FoodTruckConfig } from "../quote/pricing";
import { EMAIL_NAME, FoodTruckQuoteEmail } from "./food-truck-quote";

// Franchise 15's real values — see the zestia_food_truck_config migration.
const config: FoodTruckConfig = {
	base_price_per_person_cents: 1600,
	default_service_hours: 3,
	additional_hour_rate_cents: 15000,
	service_fee_percent: 15,
	sales_tax_percent: 6,
	minimum_booking_fee_cents: 200000,
	date_hold_deposit_cents: 35000,
	add_ons: [
		{ key: "greek_salad", label: "Greek Salad", description: null, price_per_person_cents: 300 },
	],
};

const quote: FoodTruckQuoteBody = {
	type: "foodTruckInquiry",
	firstName: "Jane",
	lastName: "Doe",
	email: "jane@example.com",
	phone: "(586) 313-2480",
	eventType: "Private Party",
	eventDate: "2026-05-10",
	startTime: "17:30",
	endTime: "21:30",
	eventLocation: "123 Main St, Detroit, MI",
	guests: 80,
	addOns: ["greek_salad"],
	extraHours: 1,
	estimatedTotalCents: 247535,
	estimatedTotalDollars: 2476,
	notes: "Parking lot behind venue",
};

describe("FoodTruckQuoteEmail", () => {
	it("applies the franchise name and brand color", async () => {
		const html = await render(FoodTruckQuoteEmail({ franchiseName: "Zestia", primaryColor: "#e85d26", quote, pricing: getQuotePricing(quote, config) }));
		expect(html).toContain("Zestia");
		expect(html).toContain("#e85d26");
	});

	it("labels the body kicker with the email's name", async () => {
		const html = await render(FoodTruckQuoteEmail({ franchiseName: "Zestia", primaryColor: "#e85d26", quote, pricing: getQuotePricing(quote, config) }));
		expect(html).toContain(EMAIL_NAME);
	});

	it("formats the base price, add-on price, and estimated total as dollars", async () => {
		const html = await render(FoodTruckQuoteEmail({ franchiseName: "Zestia", primaryColor: "#e85d26", quote, pricing: getQuotePricing(quote, config) }));
		expect(html).toContain("$16.00");
		expect(html).toContain("$3.00");
		// the *label* renders even though the wire value is the key
		expect(html).toContain("Greek Salad");
		// 80 guests * $19.00/person (base $16 + $3 add-on) + 1 extra hour ($150) = $1670 subtotal
		// + 15% service fee ($250.50) + 6% tax on (subtotal+fee) = $1920.50 * 1.06 = $2035.73
		expect(html).toMatch(/\$2,035\.7[23]/);
	});

	it("shows 'None' when no add-ons were selected", async () => {
		const html = await render(
			FoodTruckQuoteEmail({ franchiseName: "Zestia", primaryColor: "#e85d26", quote: { ...quote, addOns: [] }, pricing: getQuotePricing({ ...quote, addOns: [] }, config) }),
		);
		expect(html).toContain("None");
	});

	it("includes notes only when present", async () => {
		const withNotes = await render(FoodTruckQuoteEmail({ franchiseName: "Zestia", primaryColor: "#e85d26", quote, pricing: getQuotePricing(quote, config) }));
		expect(withNotes).toContain("Parking lot behind venue");

		const withoutNotes = await render(
			FoodTruckQuoteEmail({ franchiseName: "Zestia", primaryColor: "#e85d26", quote: { ...quote, notes: "" }, pricing: getQuotePricing(quote, config) }),
		);
		expect(withoutNotes).not.toContain("Additional Notes");
	});
});
