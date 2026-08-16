import { describe, expect, it } from "vitest";
import { dbSelectionKey, selectionKey } from "./selectionKey";

const incoming = (portion: string | null) => [
	{
		rule_id: 7,
		selections: [
			{ type: "component" as const, id: 12, quantity: 1, upcharge: 50, portion, name: "" },
		],
	},
];

const dbRow = (portion: string | null) => [
	{ rule_id: 7, component_id: 12, quantity: 1, upcharge_price: 50, portion },
];

describe("selection change detection", () => {
	it("matches an unchanged whole-item selection", () => {
		expect(selectionKey(incoming(null))).toBe(dbSelectionKey([], dbRow(null)));
	});

	it("matches an unchanged portioned selection", () => {
		expect(selectionKey(incoming("1/2"))).toBe(dbSelectionKey([], dbRow("1/2")));
	});

	it("sees moving a topping from one half to the other as a change", () => {
		expect(selectionKey(incoming("1/2"))).not.toBe(dbSelectionKey([], dbRow("2/2")));
	});

	it("sees narrowing a whole-item topping to one half as a change", () => {
		expect(selectionKey(incoming("1/2"))).not.toBe(dbSelectionKey([], dbRow(null)));
	});

	it("is order-independent across rules and types", () => {
		const a = selectionKey([
			{ rule_id: 7, selections: [
				{ type: "component" as const, id: 12, quantity: 1, upcharge: 50, portion: "1/2", name: "" },
				{ type: "item" as const, id: 3, quantity: 1, upcharge: 0, portion: null, name: "" },
			] },
		]);
		const b = dbSelectionKey(
			[{ rule_id: 7, item_id: 3, quantity: 1, upcharge_price: 0, portion: null }],
			[{ rule_id: 7, component_id: 12, quantity: 1, upcharge_price: 50, portion: "1/2" }],
		);
		expect(a).toBe(b);
	});

	it("does not collide a component and an item sharing an id", () => {
		expect(
			dbSelectionKey([{ rule_id: 7, item_id: 12, quantity: 1, upcharge_price: 50, portion: null }], []),
		).not.toBe(dbSelectionKey([], dbRow(null)));
	});
});
