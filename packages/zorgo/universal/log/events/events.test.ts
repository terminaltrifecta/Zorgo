import { describe, expect, it } from "vitest";
import { ACTIONABLE_EVENTS, inventory, order, website } from "./index";
import { descriptorsIn, type Descriptor } from "../define";

describe("descriptor tree", () => {
	it("nests catering under order", () => {
		expect(order.catering.requested.name).toBe("order.catering.requested");
		expect(order.catering.confirmed.name).toBe("order.catering.confirmed");
		expect(order.catering.charge_failed.name).toBe("order.catering.charge_failed");
	});

	// The point of spreading orderShapes into both: catering inherits every order action,
	// so adding one is a single line rather than two that drift.
	it("gives catering every shared order action", () => {
		const shared = ["placed", "requested", "confirmed", "paid", "completed", "canceled"] as const;
		for (const action of shared) {
			expect(order[action].name).toBe(`order.${action}`);
			expect(order.catering[action].name).toBe(`order.catering.${action}`);
			expect(order.catering[action].schema.shape).toEqual(order[action].schema.shape);
		}
	});
});

describe("ACTIONABLE_EVENTS", () => {
	const byName = new Map(descriptorsIn([order, inventory]).map((d) => [d.name, d]));

	// Derived from `actionable()` at the declaration site, so this pins the exact membership
	// rather than the shape of a hand-kept list. A new actionable descriptor fails here first,
	// then again in agent_service's registry.test.ts if no skill subscribes to it.
	it("is exactly the descriptors marked actionable", () => {
		expect([...ACTIONABLE_EVENTS].sort()).toEqual(
			[
				"inventory.component_added",
				"inventory.ingredient_added",
				"inventory.stock_changed",
				"order.canceled",
				"order.catering.charge_failed",
				"order.catering.confirmed",
				"order.catering.requested",
				"order.completed",
				"order.paid",
				"order.placed",
				"order.rescheduled",
			].sort(),
		);
	});

	it("contains no orphan strings", () => {
		for (const name of ACTIONABLE_EVENTS) expect(byName.has(name)).toBe(true);
	});

	// Without the allowlist every page view would write a no-op pg-boss job.
	it("excludes non-actionable descriptors", () => {
		expect(ACTIONABLE_EVENTS.has(website.page_viewed.name)).toBe(false);
		expect(ACTIONABLE_EVENTS.has(order.failed.name)).toBe(false);
	});

	// Spreading orderShapes into both subtrees must not spread actionability with it —
	// order.catering.placed and order.completed's catering twin are not acted on.
	it("does not leak actionability across the catering spread", () => {
		expect(order.catering.placed.actionable).toBe(false);
		expect(order.catering.completed.actionable).toBe(false);
		expect(order.catering.paid.actionable).toBe(false);
		expect(order.catering.canceled.actionable).toBe(false);
		expect(order.requested.actionable).toBe(false);
		expect(order.confirmed.actionable).toBe(false);
	});

	// franchiseId is what stops handleTriggerJob fanning out to every franchise on the platform.
	it("requires franchiseId on every actionable descriptor", () => {
		for (const name of ACTIONABLE_EVENTS) {
			const d = byName.get(name)!;
			const withoutFranchise = d.schema.safeParse({ orderId: 1, locationId: 2 });
			expect(withoutFranchise.success, `${name} accepted a payload with no franchiseId`).toBe(false);
		}
	});
});

// One case per emitter: the exact payload that call site builds must parse. A safeParse
// failure only console.errors and drops the log row, so nothing else catches a drift here.
describe("live emitter payloads", () => {
	const cases: Array<[string, Descriptor, unknown]> = [
		["create-order.ts", order.placed, { orderId: 1, franchiseId: 2, locationId: 3, total: 1250, itemCount: 2 }],
		["OrderStore.createPosOrder", order.placed, { orderId: 1, franchiseId: 2, locationId: 3, total: 0, itemCount: 0 }],
		["OrderStore.completeOrder", order.completed, { orderId: 1, franchiseId: 2, locationId: 3 }],
		["webhook.ts order.paid", order.paid, { orderId: 1, franchiseId: 2, locationId: 3, paymentMethod: "card" }],
		["webhook.ts order.completed", order.completed, { orderId: 1, franchiseId: 2, locationId: 3 }],
		["utils.ts trackOrderCompleted", order.paid, { orderId: 1, franchiseId: 2, locationId: 3, paymentMethod: "cash" }],
		["orders.ts void", order.canceled, { orderId: 1, franchiseId: 2, locationId: 3, reason: null }],
		["refund.ts full refund", order.canceled, { orderId: 1, franchiseId: 2, locationId: 3, reason: "refund" }],
		["orders.ts confirm (device)", order.catering.confirmed, { orderId: 1, franchiseId: 2, locationId: 3, via: "pos", deviceId: 9 }],
		["orders.ts confirm (user)", order.catering.confirmed, { orderId: 1, franchiseId: 2, locationId: 3, via: "dashboard", userId: "u-1" }],
		["catering.ts email link", order.catering.confirmed, { orderId: 1, franchiseId: 2, locationId: 3, via: "email_link" }],
		["webhook.ts setup_intent", order.catering.requested, { orderId: 1, franchiseId: 2, locationId: 3 }],
		["utils.ts processNewOrder", order.catering.requested, { orderId: 1, franchiseId: 2, locationId: 3 }],
		["cateringCharge.ts", order.catering.charge_failed, { orderId: 1, franchiseId: 2, locationId: 3, chargeId: 7 }],
		["deduction.ts", inventory.stock_changed, { franchiseId: 2, locationId: 3 }],
		["inventory.ts stock", inventory.stock_changed, { franchiseId: 2, locationId: 3 }],
		["inventory.ts ingredient", inventory.ingredient_added, { franchiseId: 2, locationId: 3, locationIngredientId: 5, ingredientName: "Onion" }],
		["inventory.ts component", inventory.component_added, { franchiseId: 2, locationId: 3, locationComponentId: 5, componentName: "Cup" }],
	];

	for (const [site, descriptor, payload] of cases) {
		it(`${site} → ${descriptor.name}`, () => {
			const parsed = descriptor.schema.safeParse(payload);
			expect(parsed.success ? null : parsed.error.issues).toBe(null);
		});
	}
});
