import { describe, expect, it } from "vitest";
import type { FoodTruckQuoteBody } from "../types";
import { UnknownAddOnError, getQuotePricing, type FoodTruckConfig } from "./pricing";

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
        { key: "drink", label: "Bottled Water or Soda", description: null, price_per_person_cents: 250 },
    ],
};

const quote = (over: Partial<FoodTruckQuoteBody> = {}): FoodTruckQuoteBody => ({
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
    addOns: [],
    extraHours: 0,
    estimatedTotalCents: 0,
    estimatedTotalDollars: 0,
    notes: "",
    ...over,
});

describe("getQuotePricing", () => {
    it("prices from config, not constants", () => {
        // 80 × ($16 base + $3 salad) = $1520, + 1 extra hour ($150) = $1670 subtotal
        // + 15% fee ($250.50) → $1920.50, + 6% tax ($115.23) = $2035.73
        const p = getQuotePricing(quote({ addOns: ["greek_salad"] }), config);
        expect(p.extraHours).toBe(1);
        expect(p.perPersonCents).toBe(1900);
        expect(p.subtotalCents).toBe(167000);
        expect(p.serviceFeeCents).toBe(25050);
        expect(p.taxCents).toBe(11523);
        expect(p.rawTotalCents).toBe(203573);
    });

    it("follows the config rather than the old hardcoded numbers", () => {
        const cheaper = { ...config, base_price_per_person_cents: 1000, service_fee_percent: 0, sales_tax_percent: 0 };
        const p = getQuotePricing(quote({ guests: 10, startTime: "17:00", endTime: "20:00" }), cheaper);
        expect(p.rawTotalCents).toBe(10000);
    });

    it("resolves add-ons by key and carries the label through for display", () => {
        const p = getQuotePricing(quote({ addOns: ["drink"] }), config);
        expect(p.addOns).toEqual([
            { key: "drink", label: "Bottled Water or Soda", pricePerPersonCents: 250 },
        ]);
    });

    // The defect this whole change exists to kill: the old map keyed on display
    // name with `?? 0`, so a renamed add-on was silently free in the quote email.
    it("throws on an unknown add-on instead of pricing it at zero", () => {
        expect(() => getQuotePricing(quote({ addOns: ["Greek Salad"] }), config)).toThrow(UnknownAddOnError);
        expect(() => getQuotePricing(quote({ addOns: ["nope"] }), config)).toThrow(/unknown food truck add-on: nope/);
    });

    it("flags a quote under the minimum booking fee", () => {
        // 10 guests, no add-ons, no extra hours: nowhere near $2,000.
        const under = getQuotePricing(quote({ guests: 10, startTime: "17:00", endTime: "20:00" }), config);
        expect(under.rawTotalCents).toBeLessThan(config.minimum_booking_fee_cents);
        expect(under.meetsMinimum).toBe(false);

        expect(getQuotePricing(quote({ addOns: ["greek_salad"] }), config).meetsMinimum).toBe(true);
    });

    it("charges no extra hours when the event fits the default service window", () => {
        const p = getQuotePricing(quote({ startTime: "17:00", endTime: "20:00" }), config);
        expect(p.extraHours).toBe(0);
        expect(p.extraHoursCents).toBe(0);
    });
});
