import { describe, expect, it } from "vitest";
import { calculateCharges, calculateDeliveryFee } from "./priceUtils";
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
	it("charges the flat fee only on delivery orders", () => {
		expect(calculateDeliveryFee({ type_id: DELIVERY }, config)).toBe(399);
		expect(calculateDeliveryFee({ type_id: TAKEOUT }, config)).toBe(0);
		expect(calculateDeliveryFee({ type_id: DINE_IN }, config)).toBe(0);
	});

	it("is zero when the franchise has no fee configured", () => {
		expect(calculateDeliveryFee({ type_id: DELIVERY }, null)).toBe(0);
		expect(calculateDeliveryFee({ type_id: DELIVERY }, {})).toBe(0);
		expect(
			calculateDeliveryFee({ type_id: DELIVERY }, { delivery_fee_cents: null }),
		).toBe(0);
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
});
