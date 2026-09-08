import { beforeEach, describe, expect, it } from "vitest";
import CartStore from "./CartStore";
import LocationStore from "./LocationStore";
import MenuStore from "./MenuStore";
import { ORDER_STORE_CONSTANTS } from "../constants";
import { distanceInMiles } from "../utils/orderUtils";
import type { Location } from "../interfaces";

const { DINE_IN, TAKEOUT, DELIVERY } = ORDER_STORE_CONSTANTS.ORDER_TYPE;
const COORDS = { lat: 42.2808, lng: -83.743 };
const ANN_ARBOR = { lat: 42.2808, lng: -83.743 };
const DETROIT = { lat: 42.3314, lng: -83.0458 };

const order = () => CartStore.getState().workingOrder;

describe("CartStore delivery address", () => {
	beforeEach(() => {
		CartStore.getState().setOrderType(DELIVERY);
		CartStore.getState().setDeliveryAddress(undefined);
	});

	it("stores address and coordinates together", () => {
		CartStore.getState().setDeliveryAddress("123 Main St", COORDS);
		expect(order().delivery_address).toBe("123 Main St");
		expect(order().delivery_lat).toBe(COORDS.lat);
		expect(order().delivery_lng).toBe(COORDS.lng);
	});

	it("accepts an address with no coordinates (typed freehand)", () => {
		CartStore.getState().setDeliveryAddress("Behind the red barn");
		expect(order().delivery_address).toBe("Behind the red barn");
		expect(order().delivery_lat).toBeNull();
		expect(order().delivery_lng).toBeNull();
	});

	it("drops stale coordinates when the address is replaced without new ones", () => {
		CartStore.getState().setDeliveryAddress("123 Main St", COORDS);
		CartStore.getState().setDeliveryAddress("456 Other Rd");
		expect(order().delivery_lat).toBeNull();
		expect(order().delivery_lng).toBeNull();
	});

	it("clears coordinates when the address is blanked", () => {
		CartStore.getState().setDeliveryAddress("123 Main St", COORDS);
		CartStore.getState().setDeliveryAddress("   ");
		expect(order().delivery_address).toBeUndefined();
		expect(order().delivery_lat).toBeNull();
	});

	it("clears address and coordinates when leaving delivery", () => {
		CartStore.getState().setDeliveryAddress("123 Main St", COORDS);
		CartStore.getState().setOrderType(TAKEOUT);
		expect(order().delivery_address).toBeUndefined();
		expect(order().delivery_lat).toBeNull();
		expect(order().delivery_lng).toBeNull();
	});
});

describe("tentative delivery fee", () => {
	beforeEach(() => {
		MenuStore.setState({
			franchiseDeliveryConfig: {
				does_deliver: true,
				delivery_fee_cents: 500,
			},
		});
	});

	it("applies the configured fee as soon as delivery is selected", () => {
		CartStore.getState().setOrderType(DELIVERY);
		expect(order().delivery_fee).toBe(500);
	});

	it("clears the fee when switching away from delivery", () => {
		CartStore.getState().setOrderType(DELIVERY);
		CartStore.getState().setOrderType(TAKEOUT);
		expect(order().delivery_fee).toBe(0);
	});

	it("is zero when the franchise has no fee configured", () => {
		MenuStore.setState({ franchiseDeliveryConfig: { does_deliver: true } });
		CartStore.getState().setOrderType(DELIVERY);
		expect(order().delivery_fee).toBe(0);
	});
});

describe("per-mile delivery fee", () => {
	beforeEach(() => {
		MenuStore.setState({
			franchiseDeliveryConfig: {
				does_deliver: true,
				delivery_fee_cents: 500,
				cents_per_mile: 10,
			},
		});
		LocationStore.setState({
			selectedLocation: { location_id: 1, ...ANN_ARBOR } as Location,
		});
		CartStore.getState().setOrderType(TAKEOUT);
		CartStore.getState().setOrderType(DELIVERY);
	});

	it("adds the per-mile surcharge once the address resolves", () => {
		expect(order().delivery_fee).toBe(500);
		CartStore.getState().setDeliveryAddress("Detroit", DETROIT);
		expect(order().delivery_fee).toBe(
			500 + Math.round(10 * distanceInMiles(ANN_ARBOR, DETROIT)),
		);
	});

	it("charges only the flat fee for a freehand address", () => {
		CartStore.getState().setDeliveryAddress("Behind the red barn");
		expect(order().delivery_fee).toBe(500);
	});

	it("keeps the resolved fee when the delivery tab is re-selected", () => {
		CartStore.getState().setDeliveryAddress("Detroit", DETROIT);
		const resolved = order().delivery_fee;
		CartStore.getState().setOrderType(DELIVERY);
		expect(order().delivery_fee).toBe(resolved);
	});
});

describe("CartStore order type", () => {
	it("keeps delivery instead of collapsing it to dine-in", () => {
		CartStore.getState().setOrderType(DELIVERY);
		expect(order().type_id).toBe(DELIVERY);
	});

	it("falls back to dine-in for unknown types", () => {
		CartStore.getState().setOrderType(99);
		expect(order().type_id).toBe(DINE_IN);
	});
});
