import { describe, expect, it } from "vitest";
import {
	distanceInMiles,
	getOrderDueTime,
	getOrderType,
	isWithinDeliveryRadius,
} from "./orderUtils";
import { isDeliveryAvailable } from "../franchiseFeatureConfigs";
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

	it("treats missing coordinates as out of range, not unrestricted", () => {
		expect(isWithinDeliveryRadius(null, DETROIT, 50)).toBe(false);
		expect(isWithinDeliveryRadius(ANN_ARBOR, null, 50)).toBe(false);
	});

	it("treats an unset radius as unrestricted", () => {
		expect(isWithinDeliveryRadius(ANN_ARBOR, DETROIT, null)).toBe(true);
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
