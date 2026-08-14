import { describe, it, expect } from "vitest";
import { getRuleProgress, toggleRuleSelection } from "./orderUtils";
import type { OrderItem, Rule, RuleComponent } from "../interfaces";

const rule = (r: Partial<Rule>): Rule =>
	({ rule_id: 1, group_name: "Size", min_selection: 1, included_quantity: 0, ...r }) as Rule;

const option = (id: number, name: string): RuleComponent =>
	({ component_id: id, name, upcharge_price: 0 }) as RuleComponent;

const item = (): OrderItem => ({ selections: [] }) as unknown as OrderItem;

const pick = (i: OrderItem, r: Rule, o: RuleComponent) =>
	toggleRuleSelection(i, r, o, "component");

const chosenIds = (i: OrderItem, r: Rule) =>
	i.selections?.find((s) => s.rule_id === r.rule_id)?.selections.map((s) => s.id) ?? [];

describe("toggleRuleSelection", () => {
	it("swaps rather than dead-ends on a Choose-1 rule", () => {
		const r = rule({ min_selection: 1, max_selection: 1 });
		const after = pick(pick(item(), r, option(10, "Small")), r, option(20, "Large"));
		expect(chosenIds(after, r)).toEqual([20]);
	});

	it("still rejects additions past a multi-select max", () => {
		const r = rule({ min_selection: 0, max_selection: 2 });
		let i = pick(pick(item(), r, option(10, "A")), r, option(20, "B"));
		i = pick(i, r, option(30, "C"));
		expect(chosenIds(i, r)).toEqual([10, 20]);
	});

	it("deselects an already-picked option", () => {
		const r = rule({ min_selection: 0, max_selection: 1 });
		const after = pick(pick(item(), r, option(10, "A")), r, option(10, "A"));
		expect(chosenIds(after, r)).toEqual([]);
	});
});

describe("getRuleProgress", () => {
	it("reports progress toward an unmet minimum", () => {
		const r = rule({ min_selection: 2, max_selection: 3 });
		const p = getRuleProgress(pick(item(), r, option(10, "A")), r);
		expect(p).toMatchObject({ selected: 1, satisfied: false, locked: false });
		expect(p.message).toBe("Choose 2 to 3 · 1 selected");
	});

	it("drops the count once satisfied", () => {
		const r = rule({ min_selection: 1, max_selection: 1 });
		expect(getRuleProgress(pick(item(), r, option(10, "A")), r)).toMatchObject({
			satisfied: true,
			message: "Choose 1",
		});
	});

	it("never locks a Choose-1 rule, since it swaps", () => {
		const r = rule({ min_selection: 1, max_selection: 1 });
		expect(getRuleProgress(pick(item(), r, option(10, "A")), r).locked).toBe(false);
	});

	it("locks a multi-select rule at its max", () => {
		const r = rule({ min_selection: 0, max_selection: 2 });
		const i = pick(pick(item(), r, option(10, "A")), r, option(20, "B"));
		expect(getRuleProgress(i, r).locked).toBe(true);
	});
});
