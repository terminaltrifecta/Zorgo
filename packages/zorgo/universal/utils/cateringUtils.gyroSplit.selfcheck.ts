/**
 * Self-check for the gyro bar protein-splitting bug fixed in getOrderComponentBreakdown
 * (Zestia catering "Gyro Bar": picking meat + falafel didn't split the headcount between
 * them like picking two meats did). Not a test-framework test — run directly with:
 *   npx tsx packages/zorgo/universal/utils/cateringUtils.gyroSplit.selfcheck.ts
 * Exits non-zero (via assert throwing) if the split regresses.
 */
import assert from "node:assert";
import { getOrderComponentBreakdown } from "./cateringUtils";

function orderWithProteinSelections(selections: any[]) {
	return {
		items: [
			{
				item_id: 386,
				name: "Gyro Bar",
				quantity: 100,
				selections: [
					{ rule_id: 446, group_name: "Protein Choice", selections },
				],
			},
		],
	} as any;
}

// Two meats: headcount should split evenly between them (pre-existing, must not regress).
const twoMeats = getOrderComponentBreakdown(
	orderWithProteinSelections([
		{ type: "component", id: 20, name: "Traditional Gyro", quantity: 1, upcharge: 0, serving_weight: 4 },
		{ type: "component", id: 21, name: "Chicken", quantity: 1, upcharge: 0, serving_weight: 4 },
	]),
);
assert.strictEqual(twoMeats.find((c) => c.id === 20)!.quantity_servings, 50);
assert.strictEqual(twoMeats.find((c) => c.id === 21)!.quantity_servings, 50);

// Meat + falafel (1 portion = 2 balls, sel.quantity=2): falafel must split its ball
// count by the same componentCount as the meat splits its headcount, not claim the
// full order quantity. 100 guests / 2 proteins = 50 falafel portions * 2 balls = 100 balls.
const meatAndFalafel = getOrderComponentBreakdown(
	orderWithProteinSelections([
		{ type: "component", id: 20, name: "Traditional Gyro", quantity: 1, upcharge: 0, serving_weight: 4 },
		{ type: "component", id: 22, name: "Falafel", quantity: 2, upcharge: 0 },
	]),
);
assert.strictEqual(meatAndFalafel.find((c) => c.id === 20)!.quantity_servings, 50);
assert.strictEqual(meatAndFalafel.find((c) => c.id === 22)!.quantity_servings, 100);

console.log("cateringUtils gyro-split selfcheck passed");
