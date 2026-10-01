import { describe, expect, it } from "vitest";
import { orderIntakeBlockReason } from "./locationOrderingAvailability";
import { ORDER_STORE_CONSTANTS } from "../constants";

const { DINE_IN, TAKEOUT, DELIVERY } = ORDER_STORE_CONSTANTS.ORDER_TYPE;
const open = { name: "Mavericks", force_close: false, delivery_paused: false };

describe("orderIntakeBlockReason", () => {
	it("lets every order type through an open location", () => {
		for (const type of [DINE_IN, TAKEOUT, DELIVERY]) {
			expect(orderIntakeBlockReason(open, type)).toBeNull();
		}
	});

	it("blocks every order type at a force-closed location, naming it", () => {
		const closed = { ...open, force_close: true };
		for (const type of [DINE_IN, TAKEOUT, DELIVERY]) {
			expect(orderIntakeBlockReason(closed, type)).toBe(
				"Mavericks isn't accepting orders right now.",
			);
		}
	});

	it("blocks only delivery while delivery is paused", () => {
		const paused = { ...open, delivery_paused: true };
		expect(orderIntakeBlockReason(paused, DELIVERY)).toBe(
			"Mavericks isn't taking delivery orders right now.",
		);
		expect(orderIntakeBlockReason(paused, TAKEOUT)).toBeNull();
		expect(orderIntakeBlockReason(paused, DINE_IN)).toBeNull();
	});

	it("reports the closure, not the pause, when both are on", () => {
		const both = { ...open, force_close: true, delivery_paused: true };
		expect(orderIntakeBlockReason(both, DELIVERY)).toMatch(/isn't accepting orders/);
	});

	it("treats a location row that predates the pause column as not paused", () => {
		expect(orderIntakeBlockReason({ name: "Mavericks" }, DELIVERY)).toBeNull();
	});

	it("does not mistake a missing order type for delivery", () => {
		const paused = { ...open, delivery_paused: true };
		expect(orderIntakeBlockReason(paused, undefined)).toBeNull();
		expect(orderIntakeBlockReason(paused, null)).toBeNull();
	});
});
