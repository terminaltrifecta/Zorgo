import { describe, expect, it } from "vitest";
import { PortionSchema, PortionSchemeSchema } from "../schemas";
import {
	divisionsFor,
	parsePortionKey,
	portionKey,
	portionLabel,
	portionWeight,
	remapPortion,
	splitUpcharge,
	portionRows,
	selectionWeight,
	weightedUpcharges,
} from "./portionUtils";

const scheme = (over: Record<string, unknown> = {}) =>
	PortionSchemeSchema.parse({
		id: 1,
		franchise_id: 16,
		geometry: "radial",
		name: "two sided pizza",
		max_divisions: 2,
		...over,
	});

describe("PortionSchema", () => {
	it.each(["1/2", "3/4", "1/1", "12/12"])("accepts %s", (p) => {
		expect(PortionSchema.parse(p)).toBe(p);
	});

	it.each(["3/2", "0/2", "half", "1/2/3", ""])("rejects %s", (p) => {
		expect(PortionSchema.safeParse(p).success).toBe(false);
	});
});

describe("PortionSchemeSchema", () => {
	it("rejects max below min", () => {
		expect(PortionSchemeSchema.safeParse({
			id: 1, franchise_id: 16, geometry: "radial", name: "x",
			min_divisions: 4, max_divisions: 2,
		}).success).toBe(false);
	});

	it("rejects more than 12 divisions", () => {
		expect(PortionSchemeSchema.safeParse({
			id: 1, franchise_id: 16, geometry: "radial", name: "x", max_divisions: 20,
		}).success).toBe(false);
	});
});

describe("weights and money", () => {
	it("treats an absent portion as the whole item", () => {
		expect(portionWeight(undefined)).toBe(1);
		expect(portionWeight(null)).toBe(1);
		expect(portionWeight("1/4")).toBe(0.25);
	});

	it("prorates a whole-item upcharge", () => {
		expect(splitUpcharge(100, 4)).toBe(25);
		expect(splitUpcharge(200, 2)).toBe(100);
		expect(splitUpcharge(175, 4)).toBe(44); // rounds up
	});

	// The customer must never pay less than the whole-item price by covering every
	// section; the collapse-to-whole rule is what keeps them from paying more.
	it.each([175, 200, 99, 1])("never under-charges full coverage of %i", (base) => {
		for (const d of [2, 3, 4, 6, 12]) {
			expect(splitUpcharge(base, d) * d).toBeGreaterThanOrEqual(base);
		}
	});
});

describe("divisionsFor", () => {
	it("spans min..max inclusive", () => {
		expect(divisionsFor(scheme())).toEqual([1, 2]);
		expect(divisionsFor(scheme({ min_divisions: 2, max_divisions: 6 })))
			.toEqual([2, 3, 4, 5, 6]);
	});
});

describe("portionLabel", () => {
	it("labels the whole item", () => {
		expect(portionLabel(null, scheme())).toBe("Whole");
	});

	it("uses geometry labels", () => {
		expect(portionLabel("2/2", scheme())).toBe("Right");
		expect(portionLabel("2/4", scheme({ max_divisions: 4 }))).toBe("Bottom left");
		expect(portionLabel("2/4", scheme({ geometry: "grid", max_divisions: 4 })))
			.toBe("Bottom left");
	});

	it("falls back for unlabelled counts", () => {
		expect(portionLabel("2/3", scheme({ max_divisions: 3 }))).toBe("Part 2 of 3");
	});
});

describe("remapPortion", () => {
	it("is a no-op at the same count", () => {
		expect(remapPortion("1/2", 2)).toEqual(["1/2"]);
	});

	it("expands into a multiple", () => {
		expect(remapPortion("1/2", 4)).toEqual(["1/4", "2/4"]);
		expect(remapPortion("2/2", 4)).toEqual(["3/4", "4/4"]);
		expect(remapPortion("1/2", 6)).toEqual(["1/6", "2/6", "3/6"]);
	});

	it("collapses into a divisor", () => {
		expect(remapPortion("3/4", 2)).toEqual(["2/2"]);
		expect(remapPortion("1/4", 2)).toEqual(["1/2"]);
		expect(remapPortion("4/6", 2)).toEqual(["2/2"]);
	});

	it("gives up when neither count divides the other", () => {
		expect(remapPortion("1/2", 3)).toBeNull();
		expect(remapPortion("2/3", 4)).toBeNull();
	});

	// Guards the section-ordering invariant: sections 1..n/2 of a 2n cut must be
	// exactly section 1 of a 2 cut. Numbering quarters clockwise breaks this.
	it("round-trips through every divisor cut", () => {
		for (const next of [4, 6, 12]) {
			for (const index of [1, 2]) {
				const expanded = remapPortion(`${index}/2`, next)!;
				expect(expanded).toHaveLength(next / 2);
				for (const p of expanded) {
					expect(remapPortion(p, 2)).toEqual([`${index}/2`]);
				}
			}
		}
	});
});

describe("selection keys", () => {
	it("round-trips, leaving pre-portion keys untouched", () => {
		expect(portionKey("component:123", null)).toBe("component:123");
		expect(portionKey("component:123", "1/2")).toBe("component:123@1/2");
		expect(parsePortionKey("component:123")).toEqual({
			baseKey: "component:123",
			portion: null,
		});
		expect(parsePortionKey("component:123@1/2")).toEqual({
			baseKey: "component:123",
			portion: "1/2",
		});
	});
});

describe("weightedUpcharges", () => {
	const price = () => 100;

	it("matches the old positional rule when nothing is portioned", () => {
		const got = weightedUpcharges(["c:1", "c:2", "c:3"], price, 2);
		expect([...got.values()]).toEqual([0, 0, 100]);
	});

	it("counts two halves as one included topping, not two", () => {
		const got = weightedUpcharges(["c:1@1/2", "c:1@2/2"], price, 1);
		expect([...got.values()]).toEqual([0, 0]);
	});

	it("spends a whole included slot on a half topping", () => {
		// included=1: the first topping takes the slot however little it covers,
		// so the rest pay their own share and no price changes when it's placed
		const got = weightedUpcharges(["c:1@1/2", "c:2@1/2", "c:3@1/2"], price, 1);
		expect([...got.values()]).toEqual([0, 50, 50]);
	});

	// The money invariant: covering every section must never cost less than the
	// whole item, which is why collapse exists rather than remainder distribution.
	it("never under-charges relative to the whole item", () => {
		for (const d of [2, 3, 4, 6, 12]) {
			for (const cents of [1, 25, 99, 175, 333]) {
				const keys = Array.from({ length: d }, (_, i) => `c:1@${i + 1}/${d}`);
				const total = [
					...weightedUpcharges(keys, () => cents, 0).values(),
				].reduce((a, b) => a + b, 0);
				expect(total).toBeGreaterThanOrEqual(cents);
			}
		}
	});
});

describe("portionRows", () => {
	it("is one whole row when nothing is portioned", () => {
		expect(portionRows("12", {}, 2)).toEqual([{ portion: null, value: 2 }]);
		expect(portionRows("12", { "12": 0 }, 2)).toEqual([
			{ portion: null, value: 0 },
		]);
	});

	it("removes a component from one section and leaves the rest alone", () => {
		expect(portionRows("12", { "12@1/2": 0 }, 2)).toEqual([
			{ portion: "1/2", value: 0 },
			{ portion: "2/2", value: 2 },
		]);
	});

	it("collapses to one whole row when every section agrees", () => {
		expect(portionRows("12", { "12@1/2": 0, "12@2/2": 0 }, 2)).toEqual([
			{ portion: null, value: 0 },
		]);
	});

	it("ignores other components' keys", () => {
		expect(portionRows("12", { "3@1/2": 0 }, 1)).toEqual([
			{ portion: null, value: 1 },
		]);
	});
});

describe("selectionWeight", () => {
	it("counts two halves of one topping as one", () => {
		expect(selectionWeight(["c:1@1/2", "c:1@2/2", "c:2"])).toBe(2);
	});
});
