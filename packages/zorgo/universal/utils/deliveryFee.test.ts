import { describe, expect, it } from "vitest";
import { calculateCharges, itemizeOrder, calculateDeliveryFee } from "./priceUtils";
import { ORDER_STORE_CONSTANTS } from "../constants";
import type { Order } from "../interfaces";

const { DINE_IN, TAKEOUT, DELIVERY } = ORDER_STORE_CONSTANTS.ORDER_TYPE;

const config = { delivery_fee_cents: 399 };

function makeOrder(overrides: Partial<Order> = {}): Order {
	return {
		order_id: 1,
		customer: { first_name: "A", last_name: "B", phone: "", email: "" },
		location_id: 1,
		method_id: 3, // POS — no customer service fee, isolates the delivery fee
		type_id: TAKEOUT,
		time_placed: new Date("2026-08-13T12:00:00.000Z"),
		items: [
			{ item_id: 1, name: "Taco", price: 1000, quantity: 1 } as Order["items"][number],
		],
		order_status: 1,
		charges: [],
		...overrides,
	};
}

describe("calculateDeliveryFee", () => {
	it("returns the flat fee when no per-mile rate is set", () => {
		expect(calculateDeliveryFee(config)).toBe(399);
		expect(calculateDeliveryFee(config, 12)).toBe(399);
	});

	it("adds the per-mile surcharge when miles are known", () => {
		const perMile = { delivery_fee_cents: 399, cents_per_mile: 50 };
		expect(calculateDeliveryFee(perMile, 4)).toBe(599);
		expect(calculateDeliveryFee(perMile, 0)).toBe(399);
	});

	it("falls back to the flat fee when miles are unknown", () => {
		const perMile = { delivery_fee_cents: 399, cents_per_mile: 50 };
		expect(calculateDeliveryFee(perMile)).toBe(399);
		expect(calculateDeliveryFee(perMile, null)).toBe(399);
	});

	it("rounds to whole cents", () => {
		expect(calculateDeliveryFee({ cents_per_mile: 33 }, 2.5)).toBe(83);
	});

	it("is zero when the franchise has no fee configured", () => {
		expect(calculateDeliveryFee(null)).toBe(0);
		expect(calculateDeliveryFee({})).toBe(0);
		expect(calculateDeliveryFee({ delivery_fee_cents: null })).toBe(0);
	});
});

describe("calculateCharges with delivery", () => {
	it("adds the stored fee to the total and reports it separately", () => {
		const pickup = calculateCharges(makeOrder());
		const delivery = calculateCharges(
			makeOrder({ type_id: DELIVERY, delivery_fee: 399 }),
		);

		expect(pickup.delivery_fee).toBe(0);
		expect(delivery.delivery_fee).toBe(399);
		expect(delivery.total - pickup.total).toBe(399);
	});

	it("leaves subtotal and tax untouched — the fee is not taxed", () => {
		const pickup = calculateCharges(makeOrder());
		const delivery = calculateCharges(
			makeOrder({ type_id: DELIVERY, delivery_fee: 399 }),
		);

		expect(delivery.subtotal).toBe(pickup.subtotal);
		expect(delivery.tax).toBe(pickup.tax);
	});

	it("uses the stored fee, not the current config, so history is stable", () => {
		// An order placed when the fee was 199 keeps charging 199.
		const old = calculateCharges(
			makeOrder({ type_id: DELIVERY, delivery_fee: 199 }),
		);
		expect(old.delivery_fee).toBe(199);
	});

	it("treats a missing fee on a delivery order as zero, never NaN", () => {
		const charges = calculateCharges(makeOrder({ type_id: DELIVERY }));
		expect(charges.delivery_fee).toBe(0);
		expect(Number.isNaN(charges.total)).toBe(false);
	});

	it("itemizes the fee as its own line and it lands in the total the cart shows", () => {
		const itemized = itemizeOrder(makeOrder({ type_id: DELIVERY, delivery_fee: 399 }));
		expect(itemized.deliveryFee).toBe(399);
		expect(itemized.total).toBe(
			itemized.subtotal - itemized.discount + itemized.tax + itemized.serviceFee + 399,
		);
	});
});
