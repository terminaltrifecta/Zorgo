import { describe, it, expect } from "vitest";
import { getAmountAlreadyPaid, getSuccessfulCharges } from "./priceUtils";
import type { Charge } from "../interfaces";

const charge = (c: Partial<Charge>) => c as Charge;

describe("getAmountAlreadyPaid", () => {
	it("excludes tips — a tip never reduces what the customer owes", () => {
		const charges = [charge({ charge_status: 1, total: 2000, tip: 500 })];
		expect(getAmountAlreadyPaid(charges)).toBe(1500);
	});

	it("counts only settled charges", () => {
		const charges = [
			charge({ charge_status: 1, total: 1000, tip: 0 }),
			charge({ charge_status: 2, total: 5000, tip: 0 }),
		];
		expect(getAmountAlreadyPaid(charges)).toBe(1000);
	});

	it("coerces string statuses and amounts from PostgREST", () => {
		const charges = [charge({ charge_status: "1", total: "2000", tip: "500" } as never)];
		expect(getSuccessfulCharges(charges)).toHaveLength(1);
		expect(getAmountAlreadyPaid(charges)).toBe(1500);
	});

	it("leaves a balance when a tipped split leg does not cover the order", () => {
		// The bug this replaced: summing tip-inclusive totals marked a $40 order paid
		// after a $20 leg with a $20 tip.
		const orderTotal = 4000;
		const charges = [charge({ charge_status: 1, total: 4000, tip: 2000 })];
		expect(orderTotal - getAmountAlreadyPaid(charges)).toBe(2000);
	});

	it("is zero for an order with no charges", () => {
		expect(getAmountAlreadyPaid([])).toBe(0);
	});
});
