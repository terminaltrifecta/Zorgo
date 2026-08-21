import { describe, it, expect } from "vitest";
import { poolMax } from "./poolMax";

describe("poolMax", () => {
	it("falls back to the default when unset or unparseable", () => {
		expect(poolMax(undefined)).toBe(3);
		expect(poolMax("")).toBe(3);
		expect(poolMax("abc")).toBe(3);
	});

	it("rejects values that would starve or uncap the pool", () => {
		expect(poolMax("0")).toBe(3);
		expect(poolMax("-4")).toBe(3);
		expect(poolMax("2.5")).toBe(3);
	});

	it("honours a valid override", () => {
		expect(poolMax("1")).toBe(1);
		expect(poolMax("5")).toBe(5);
	});
});
