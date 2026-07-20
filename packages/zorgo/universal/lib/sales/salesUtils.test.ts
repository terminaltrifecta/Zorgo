import { describe, expect, it } from "vitest";
import { computeScore, isBlockStale, REJECT_FILTER_VERSION, type EligibilityFactors } from "./salesUtils";

// Rating r → factor object; unconfirmed flag optional.
const f = (rating: number, unconfirmed = false) => ({ rating, evidence: "", unconfirmed });
const factors = (o: Partial<Record<keyof EligibilityFactors, ReturnType<typeof f>>>): EligibilityFactors => ({
	decision_maker: f(1), switching_incentive: f(1), operational_pain: f(1),
	digital_gap: f(1), business_fit: f(1), contract_freedom: f(1), ...o,
} as EligibilityFactors);

function daysAgo(n: number): string {
	const d = new Date();
	d.setDate(d.getDate() - n);
	return d.toISOString();
}

describe("isBlockStale", () => {
	it("is fresh when recently researched and filter version is current", () => {
		const result = isBlockStale({ researched_at: daysAgo(1), filter_version: REJECT_FILTER_VERSION });
		expect(result).toEqual({ stale: false, reasons: [] });
	});

	it("is calendar-stale past 90 days", () => {
		const result = isBlockStale({ researched_at: daysAgo(91), filter_version: REJECT_FILTER_VERSION });
		expect(result.stale).toBe(true);
		expect(result.reasons).toEqual(["calendar"]);
	});

	it("is criteria-stale when filter_version is behind current", () => {
		const result = isBlockStale({ researched_at: daysAgo(1), filter_version: REJECT_FILTER_VERSION - 1 });
		expect(result.stale).toBe(true);
		expect(result.reasons).toEqual(["criteria"]);
	});

	it("is both calendar- and criteria-stale independently, reasons additive", () => {
		const result = isBlockStale({ researched_at: daysAgo(91), filter_version: 0 });
		expect(result.stale).toBe(true);
		expect(result.reasons).toEqual(["calendar", "criteria"]);
	});

	it("treats a never-researched block as stale both ways", () => {
		const result = isBlockStale({ researched_at: null, filter_version: null });
		expect(result.stale).toBe(true);
		expect(result.reasons).toEqual(["calendar", "criteria"]);
	});
});

describe("computeScore", () => {
	it("is 100 when every factor is a confirmed 5", () => {
		expect(computeScore(factors({
			decision_maker: f(5), switching_incentive: f(5), operational_pain: f(5),
			digital_gap: f(5), business_fit: f(5), contract_freedom: f(5),
		}))).toBe(100);
	});

	it("is 0 when every factor is a confirmed 1", () => {
		expect(computeScore(factors({}))).toBe(0);
	});

	it("drops unconfirmed factors instead of scoring them worst-case", () => {
		// Two confirmed 5s; the rest unknown. Renormalized → 100, not dragged to ~35.
		const withUnknowns = computeScore(factors({
			decision_maker: f(5), operational_pain: f(5),
			switching_incentive: f(1, true), digital_gap: f(1, true),
			business_fit: f(1, true), contract_freedom: f(1, true),
		}));
		expect(withUnknowns).toBe(100);
	});

	it("still counts a confirmed worst-case 1 against the lead", () => {
		// decision_maker(25) confirmed 5, operational_pain(20) confirmed 1, rest unknown.
		// earned = 25, weight = 45 → 56.
		expect(computeScore(factors({
			decision_maker: f(5), operational_pain: f(1),
			switching_incentive: f(1, true), digital_gap: f(1, true),
			business_fit: f(1, true), contract_freedom: f(1, true),
		}))).toBe(56);
	});

	it("returns 0 when everything is unconfirmed", () => {
		expect(computeScore(factors({
			decision_maker: f(3, true), switching_incentive: f(3, true), operational_pain: f(3, true),
			digital_gap: f(3, true), business_fit: f(3, true), contract_freedom: f(3, true),
		}))).toBe(0);
	});
});
