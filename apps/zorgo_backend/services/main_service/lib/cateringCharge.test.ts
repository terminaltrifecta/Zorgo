import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Order } from "@zorgo/universal";
import { CHARGE_STATUSES, ORDER_STORE_CONSTANTS } from "@zorgo/universal";

const { paymentIntentsCreate, updateOrder, getStripeAccountIdForLocation, sendAfter, chargeUpdates } =
	vi.hoisted(() => ({
		paymentIntentsCreate: vi.fn(),
		updateOrder: vi.fn(),
		getStripeAccountIdForLocation: vi.fn(async () => "acct_test"),
		sendAfter: vi.fn(),
		chargeUpdates: [] as { patch: Record<string, unknown>; id: number }[],
	}));

vi.mock("stripe", () => ({
	default: class {
		paymentIntents = { create: paymentIntentsCreate };
	},
}));
vi.mock("./clients", () => ({
	supabase: {
		from: () => ({
			update: (patch: Record<string, unknown>) => ({
				eq: (_col: string, id: number) => ({
					throwOnError: async () => chargeUpdates.push({ patch, id }),
				}),
			}),
		}),
	},
}));
vi.mock("./utils", () => ({ getStripeAccountIdForLocation }));
vi.mock("@zorgo/universal", async () => {
	const actual = await vi.importActual<typeof import("@zorgo/universal")>("@zorgo/universal");
	return { ...actual, updateOrder };
});
vi.mock("@zorgo/backend/messaging", () => ({
	getBoss: async () => ({ sendAfter }),
	MessagingQueues: { SCHEDULED_ORDER_TRANSITION: "scheduled_order_transition" },
}));
vi.mock("@zorgo/backend/log", () => ({
	createBackendLog: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
	order: { catering: { charge_failed: "order.catering.charge_failed" } },
}));

const { chargeCateringOrder } = await import("./cateringCharge");

function order(charge: Record<string, unknown> | null, overrides: Partial<Order> = {}): Order {
	return {
		order_id: 1,
		location_id: 10,
		method_id: 2,
		is_catering: true,
		charges: charge ? [charge] : [],
		...overrides,
	} as Order;
}

const queued = {
	id: 55,
	total: 326187,
	charge_status: CHARGE_STATUSES.PAYMENT_QUEUED,
	stripe_customer_id: "cus_1",
	stripe_payment_method_id: "pm_1",
};

beforeEach(() => {
	chargeUpdates.length = 0;
	paymentIntentsCreate.mockReset().mockResolvedValue({ id: "pi_1" });
	updateOrder.mockReset();
	sendAfter.mockReset();
});

describe("chargeCateringOrder", () => {
	it("charges the queued card and promotes the order", async () => {
		const result = await chargeCateringOrder(order(queued), 1);
		expect(result).toEqual({ paymentIntentId: "pi_1" });
		expect(paymentIntentsCreate).toHaveBeenCalledWith(
			expect.objectContaining({ amount: 326187, customer: "cus_1", payment_method: "pm_1", off_session: true }),
			{ stripeAccount: "acct_test" },
		);
		expect(chargeUpdates).toEqual([{ patch: { charge_status: CHARGE_STATUSES.PENDING }, id: 55 }]);
		expect(updateOrder).toHaveBeenCalledWith(
			1,
			{ order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.CONFIRMED },
			expect.anything(),
		);
	});

	it("reports a decline with Stripe's own code and leaves the charge queued for a retry", async () => {
		paymentIntentsCreate.mockRejectedValueOnce(
			Object.assign(new Error("Your card was declined."), { code: "card_declined", decline_code: "fraudulent" }),
		);
		const result = await chargeCateringOrder(order(queued), 1);
		expect(result).toEqual({
			error: "Payment failed: Your card was declined.",
			code: "card_declined",
			declineCode: "fraudulent",
		});
		expect(chargeUpdates).toEqual([]);
		expect(updateOrder).not.toHaveBeenCalled();
	});

	it("retries cleanly after a failure — the still-queued charge is chargeable again", async () => {
		paymentIntentsCreate.mockRejectedValueOnce(new Error("No such PaymentMethod: 'pm_1'"));
		const failed = await chargeCateringOrder(order(queued), 1);
		expect("error" in failed).toBe(true);

		const retried = await chargeCateringOrder(order(queued), 1);
		expect(retried).toEqual({ paymentIntentId: "pi_1" });
	});

	it("refuses an order with no queued charge instead of throwing", async () => {
		const result = await chargeCateringOrder(order(null), 1);
		expect(result).toEqual({
			error: "Catering order has no queued payment. Customer must complete checkout before confirming.",
			code: "no_queued_payment",
		});
		expect(paymentIntentsCreate).not.toHaveBeenCalled();
	});

	it("ignores a charge that is past PAYMENT_QUEUED — no double charge on a re-entrant confirm", async () => {
		const result = await chargeCateringOrder(order({ ...queued, charge_status: CHARGE_STATUSES.PENDING }), 1);
		expect(result).toEqual(expect.objectContaining({ code: "no_queued_payment" }));
		expect(paymentIntentsCreate).not.toHaveBeenCalled();
	});

	it("schedules the confirmed→preparing transition for a requested time", async () => {
		await chargeCateringOrder(order(queued, { time_requested: "2026-09-01T17:00:00Z" } as Partial<Order>), 1);
		expect(sendAfter).toHaveBeenCalledWith(
			"scheduled_order_transition",
			{ type: "confirmed_to_preparing", orderId: 1 },
			{},
			new Date("2026-09-01T17:00:00Z"),
		);
	});
});
