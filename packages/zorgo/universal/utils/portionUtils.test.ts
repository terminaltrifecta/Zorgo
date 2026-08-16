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
	sectionLabel,
	portionGlyph,
	groupItemPortions,
	radialSectionPath,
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

describe("sectionLabel", () => {
	it("is positional on every geometry, and needs no scheme", () => {
		expect(sectionLabel("1/2")).toBe("Section 1 of 2");
		expect(sectionLabel("3/6")).toBe("Section 3 of 6");
	});

	it("calls no portion the whole item", () => {
		expect(sectionLabel(null)).toBe("Whole");
	});
});

describe("portionGlyph", () => {
	it("draws halves and the whole item", () => {
		expect(portionGlyph(null, "radial")).toBe("●");
		expect(portionGlyph("1/2", "radial")).toBe("◐");
		expect(portionGlyph("2/2", "radial")).toBe("◑");
		expect(portionGlyph("1/2", "grid")).toBe("◧");
	});

	it("returns null where unicode has no character, so the label stands alone", () => {
		expect(portionGlyph("1/3", "radial")).toBeNull();
		expect(portionGlyph("2/4", "radial")).toBeNull();
		expect(portionGlyph("1/2", "count")).toBeNull();
		expect(portionGlyph("1/2", null)).toBeNull();
	});
});

describe("groupItemPortions", () => {
	const selection = (name: string, portion: string | null) => ({
		type: "component" as const,
		id: name.length,
		quantity: 1,
		upcharge: 0,
		name,
		portion,
	});
	const item = (over: Record<string, unknown> = {}) =>
		({
			selections: [],
			components: [],
			portion_scheme: scheme(),
			...over,
		}) as any;

	it("yields one whole group when nothing is portioned", () => {
		const groups = groupItemPortions(
			item({
				selections: [
					{ rule_id: 1, group_name: "Toppings", selections: [selection("Cheese", null)] },
				],
			}),
		);
		expect(groups).toHaveLength(1);
		expect(groups[0]!.portion).toBeNull();
		expect(groups[0]!.label).toBe("Whole");
	});

	it("puts the whole item first, then sections in index order", () => {
		const groups = groupItemPortions(
			item({
				selections: [
					{
						rule_id: 1,
						group_name: "Toppings",
						selections: [
							selection("Mushroom", "2/2"),
							selection("Pepperoni", "1/2"),
							selection("Cheese", null),
						],
					},
				],
			}),
		);
		expect(groups.map((g) => g.label)).toEqual([
			"Whole",
			"Section 1 of 2",
			"Section 2 of 2",
		]);
		expect(groups[1]!.selections[0]!.selections.map((s) => s.name)).toEqual([
			"Pepperoni",
		]);
		expect(groups[1]!.glyph).toBe("◐");
	});

	it("keeps a rule's identity inside each section it appears in", () => {
		const groups = groupItemPortions(
			item({
				selections: [
					{
						rule_id: 7,
						group_name: "Toppings",
						selections: [selection("Onion", "1/2"), selection("Olive", "2/2")],
					},
				],
			}),
		);
		expect(groups.every((g) => g.selections[0]!.group_name === "Toppings")).toBe(true);
		expect(groups.every((g) => g.selections[0]!.rule_id === 7)).toBe(true);
	});

	// whole-item components are the base recipe, implied by the item's name;
	// a portioned one is the whole point of the line ("pepperoni on the left")
	it("files removals by section and keeps only portioned components as additions", () => {
		const groups = groupItemPortions(
			item({
				components: [
					{ id: 1, name: "Cheese", quantity_servings: 0, portion: "1/2" },
					{ id: 2, name: "Sauce", quantity_servings: 2, portion: null },
					{ id: 3, name: "Pepperoni", quantity_servings: 1, portion: "2/2" },
				],
			}),
		);
		expect(groups).toHaveLength(2);
		expect(groups[0]!.portion).toBe("1/2");
		expect(groups[0]!.removals.map((c) => c.name)).toEqual(["Cheese"]);
		expect(groups[0]!.additions).toEqual([]);
		expect(groups[1]!.additions.map((c) => c.name)).toEqual(["Pepperoni"]);
	});

	// a component down to nothing is "no cheese", which every surface must print
	it("never loses a component at or below zero servings", () => {
		const groups = groupItemPortions(
			item({
				components: [
					{ id: 1, name: "No Cheese", quantity_servings: 0, portion: null },
					{ id: 2, name: "No Onion", quantity_servings: -1, portion: null },
				],
			}),
		);
		expect(groups[0]!.removals.map((c) => c.name)).toEqual([
			"No Cheese",
			"No Onion",
		]);
	});

	it("keeps zero-quantity selections — what is worth printing is the surface's call", () => {
		const groups = groupItemPortions(
			item({
				selections: [
					{
						rule_id: 1,
						group_name: "Toppings",
						selections: [{ ...selection("Ghost", "1/2"), quantity: 0 }],
					},
				],
			}),
		);
		expect(groups[0]!.selections[0]!.selections).toHaveLength(1);
	});

	it("has no glyph without a scheme, so unschemed items render as before", () => {
		const groups = groupItemPortions(
			item({
				portion_scheme: null,
				selections: [
					{ rule_id: 1, group_name: "Toppings", selections: [selection("Cheese", null)] },
				],
			}),
		);
		expect(groups[0]!.glyph).toBeNull();
	});
});

describe("radialSectionPath", () => {
	it("starts section 1 at 12 o'clock", () => {
		expect(radialSectionPath(1, 2)).toContain("L 50 2");
	});

	// counter-clockwise: section 1 of 2 ends at 6 o'clock having covered the left
	it("sweeps counter-clockwise", () => {
		expect(radialSectionPath(1, 2)).toContain("0 50 98");
		expect(radialSectionPath(2, 2)).toContain("L 50 98");
	});

	it("draws a full circle when the item is uncut", () => {
		expect(radialSectionPath(1, 1)).toBe("M 50 2 A 48 48 0 1 0 49.9 2 Z");
	});
});
