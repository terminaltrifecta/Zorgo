import { describe, expect, it } from "vitest";
import {
	distanceInMiles,
	formatDueTime,
	getOrderDueTime,
	getOrderType,
	isWithinDeliveryRadius,
} from "./orderUtils";
import { isDeliveryAvailable, isDeliveryConfigured } from "../franchiseFeatureConfigs";
import { ORDER_STORE_CONSTANTS } from "../constants";

const { DINE_IN, TAKEOUT, DELIVERY } = ORDER_STORE_CONSTANTS.ORDER_TYPE;

// Ann Arbor -> Detroit, ~35mi apart by air.
const ANN_ARBOR = { lat: 42.2808, lng: -83.743 };
const DETROIT = { lat: 42.3314, lng: -83.0458 };

describe("getOrderType", () => {
	it("labels every known type, including delivery", () => {
		expect(getOrderType(DINE_IN)).toBe("Dine In");
		expect(getOrderType(TAKEOUT)).toBe("To Go");
		expect(getOrderType(DELIVERY)).toBe("Delivery");
		expect(getOrderType(99)).toBe("");
	});
});

describe("distanceInMiles", () => {
	it("is zero for identical points and symmetric", () => {
		expect(distanceInMiles(ANN_ARBOR, ANN_ARBOR)).toBeCloseTo(0, 6);
		expect(distanceInMiles(ANN_ARBOR, DETROIT)).toBeCloseTo(
			distanceInMiles(DETROIT, ANN_ARBOR),
			6,
		);
	});

	it("matches a known separation", () => {
		expect(distanceInMiles(ANN_ARBOR, DETROIT)).toBeGreaterThan(34);
		expect(distanceInMiles(ANN_ARBOR, DETROIT)).toBeLessThan(37);
	});
});

describe("isWithinDeliveryRadius", () => {
	it("accepts inside, rejects outside", () => {
		expect(isWithinDeliveryRadius(ANN_ARBOR, DETROIT, 50)).toBe(true);
		expect(isWithinDeliveryRadius(ANN_ARBOR, DETROIT, 5)).toBe(false);
	});

	it("is inclusive at the boundary", () => {
		const exact = distanceInMiles(ANN_ARBOR, DETROIT);
		expect(isWithinDeliveryRadius(ANN_ARBOR, DETROIT, exact)).toBe(true);
	});
});

describe("isDeliveryAvailable", () => {
	it("is false when delivery is off or unconfigured", () => {
		expect(isDeliveryAvailable(null)).toBe(false);
		expect(isDeliveryAvailable({ does_deliver: false })).toBe(false);
	});

	it("allows all orders when catering_only is unset", () => {
		const config = { does_deliver: true };
		expect(isDeliveryAvailable(config, { isCatering: false })).toBe(true);
		expect(isDeliveryAvailable(config, { isCatering: true })).toBe(true);
		expect(isDeliveryAvailable(config)).toBe(true);
	});

	it("restricts to catering orders when catering_only is set", () => {
		const config = { does_deliver: true, catering_only: true };
		expect(isDeliveryAvailable(config, { isCatering: true })).toBe(true);
		expect(isDeliveryAvailable(config, { isCatering: false })).toBe(false);
		expect(isDeliveryAvailable(config)).toBe(false);
	});

	it("is false while the location has delivery paused, catering or not", () => {
		const paused = { delivery_paused: true };
		expect(isDeliveryAvailable({ does_deliver: true }, { location: paused })).toBe(false);
		expect(
			isDeliveryAvailable(
				{ does_deliver: true, catering_only: true },
				{ isCatering: true, location: paused },
			),
		).toBe(false);
	});

	it("is unaffected by an unpaused or missing location", () => {
		const config = { does_deliver: true };
		expect(isDeliveryAvailable(config, { location: { delivery_paused: false } })).toBe(true);
		expect(isDeliveryAvailable(config, { location: null })).toBe(true);
	});
});

describe("isDeliveryConfigured", () => {
	it("follows does_deliver alone, so a paused location still shows its delivery control", () => {
		expect(isDeliveryConfigured(null)).toBe(false);
		expect(isDeliveryConfigured({ does_deliver: false })).toBe(false);
		expect(isDeliveryConfigured({ does_deliver: true })).toBe(true);
		expect(isDeliveryConfigured({ does_deliver: true, catering_only: true })).toBe(true);
	});
});

describe("getOrderDueTime", () => {
	const placed = new Date("2026-08-13T12:00:00.000Z");

	it("quotes longer for delivery than for pickup", () => {
		const pickup = getOrderDueTime({ type_id: TAKEOUT, time_placed: placed });
		const delivery = getOrderDueTime({ type_id: DELIVERY, time_placed: placed });
		expect(pickup.toISOString()).toBe("2026-08-13T12:20:00.000Z");
		expect(delivery.toISOString()).toBe("2026-08-13T12:45:00.000Z");
	});

	it("prefers an explicit requested time over the estimate", () => {
		const due = getOrderDueTime({
			type_id: DELIVERY,
			time_placed: placed,
			time_requested: "2026-08-13T18:30:00.000Z",
		});
		expect(due.toISOString()).toBe("2026-08-13T18:30:00.000Z");
	});

	it("uses the franchise's delivery_minutes when configured", () => {
		const due = getOrderDueTime({ type_id: DELIVERY, time_placed: placed }, 90);
		expect(due.toISOString()).toBe("2026-08-13T13:30:00.000Z");
	});

	it("ignores delivery_minutes for non-delivery orders", () => {
		const due = getOrderDueTime({ type_id: TAKEOUT, time_placed: placed }, 90);
		expect(due.toISOString()).toBe("2026-08-13T12:20:00.000Z");
	});

	it("falls back to the default when delivery_minutes is null", () => {
		const due = getOrderDueTime({ type_id: DELIVERY, time_placed: placed }, null);
		expect(due.toISOString()).toBe("2026-08-13T12:45:00.000Z");
	});

	it("falls back to the estimate when time_requested is unparseable", () => {
		const due = getOrderDueTime({
			type_id: DELIVERY,
			time_placed: placed,
			time_requested: "not a date",
		});
		expect(due.toISOString()).toBe("2026-08-13T12:45:00.000Z");
	});
});

describe("formatDueTime", () => {
	const now = new Date(2026, 9, 1, 12, 0);

	it("shows only the time for a due time on the same day", () => {
		expect(formatDueTime(new Date(2026, 9, 1, 16, 30), now)).toBe("4:30 PM");
	});

	it("adds the day for a due time on another day, either direction", () => {
		expect(formatDueTime(new Date(2026, 9, 2, 11, 15), now)).toBe("Fri 10/2 11:15 AM");
		expect(formatDueTime(new Date(2026, 8, 30, 23, 45), now)).toBe("Wed 9/30 11:45 PM");
	});

	it("treats just past midnight as the next day", () => {
		expect(formatDueTime(new Date(2026, 9, 2, 0, 5), now)).toBe("Fri 10/2 12:05 AM");
	});
});
