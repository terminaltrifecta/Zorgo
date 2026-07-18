import { describe, expect, it } from "vitest";
import { getBlockDisplayStatus, isBlockStale, REJECT_FILTER_VERSION, type SalesBlock } from "./salesUtils";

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

function block(overrides: Partial<SalesBlock> = {}): SalesBlock {
	return {
		id: "882a1072a3fffff",
		status: "researched",
		researched_at: daysAgo(1),
		filter_version: REJECT_FILTER_VERSION,
		batch_id: "batch-1",
		...overrides,
	};
}

describe("getBlockDisplayStatus", () => {
	it("is unresearched when no row exists", () => {
		expect(getBlockDisplayStatus(null)).toBe("unresearched");
		expect(getBlockDisplayStatus(undefined)).toBe("unresearched");
	});

	it("is queued/researching regardless of staleness", () => {
		expect(getBlockDisplayStatus(block({ status: "queued", researched_at: null }))).toBe("queued");
		expect(getBlockDisplayStatus(block({ status: "researching", researched_at: null }))).toBe("researching");
	});

	it("is researched when researched and not stale", () => {
		expect(getBlockDisplayStatus(block())).toBe("researched");
	});

	it("is overdue when researched but stale (either reason)", () => {
		expect(getBlockDisplayStatus(block({ researched_at: daysAgo(91) }))).toBe("overdue");
		expect(getBlockDisplayStatus(block({ filter_version: 0 }))).toBe("overdue");
	});
});
