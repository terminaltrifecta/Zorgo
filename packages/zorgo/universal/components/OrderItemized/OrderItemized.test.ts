import { describe, expect, it } from "vitest";
import type { ItemizedAddOn, ItemizedLine } from "../../utils/priceUtils";
import {
	ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES,
	formatAddOnPrice,
	formatCateringLineLabel,
	mergeOrderItemizedItemClasses,
} from "./OrderItemized";

function line(overrides: Partial<ItemizedLine> = {}): ItemizedLine {
	return { name: "Gyro Bar", quantity: 40, unitPrice: 1285, lineTotal: 51400, addOns: [], ...overrides };
}

function addOn(overrides: Partial<ItemizedAddOn> = {}): ItemizedAddOn {
	return { name: "Steak", groupName: "Proteins", upcharge: 150, ...overrides };
}

describe("formatCateringLineLabel", () => {
	it("renders guests × unit rate, not ×N", () => {
		expect(formatCateringLineLabel(line())).toBe("40 guests × $12.85/person");
	});
});

describe("formatAddOnPrice", () => {
	it("renders 'included' for a zero upcharge", () => {
		expect(formatAddOnPrice(addOn({ upcharge: 0 }))).toBe("included");
	});

	it("renders the upcharge for a non-zero amount", () => {
		expect(formatAddOnPrice(addOn({ upcharge: 150 }))).toBe("+$1.50");
	});

	it("suffixes /person only for a per-person line", () => {
		expect(formatAddOnPrice(addOn({ upcharge: 150 }), true)).toBe("+$1.50/person");
		expect(formatAddOnPrice(addOn({ upcharge: 150 }), false)).toBe("+$1.50");
	});
});

describe("mergeOrderItemizedItemClasses", () => {
	it("keeps every default when no overrides are passed", () => {
		expect(mergeOrderItemizedItemClasses()).toEqual(ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES);
	});

	it("replaces an overridden slot outright rather than appending to it", () => {
		const merged = mergeOrderItemizedItemClasses({ lineName: "text-brand-500" });
		expect(merged.lineName).toBe("text-brand-500");
		expect(merged.root).toBe(ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES.root);
	});

	it("keeps the default for a slot left undefined in the overrides object", () => {
		const merged = mergeOrderItemizedItemClasses({ lineName: undefined });
		expect(merged.lineName).toBe(ORDER_ITEMIZED_DEFAULT_ITEM_CLASSES.lineName);
	});
});
