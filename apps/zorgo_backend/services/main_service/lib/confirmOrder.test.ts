import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Access, Order } from "@zorgo/universal";
import { ORDER_STORE_CONSTANTS } from "@zorgo/universal";

const { chargeCateringOrder, franchiseOfLocation, updateOrder, logInfo } = vi.hoisted(() => ({
	chargeCateringOrder: vi.fn(),
	franchiseOfLocation: vi.fn(async () => 1),
	updateOrder: vi.fn(),
	logInfo: vi.fn(),
}));

vi.mock("./cateringCharge", () => ({ chargeCateringOrder }));
vi.mock("./locations", () => ({ franchiseOfLocation }));
vi.mock("@zorgo/universal", async () => {
	const actual = await vi.importActual<typeof import("@zorgo/universal")>("@zorgo/universal");
	return { ...actual, updateOrder };
});
vi.mock("@zorgo/backend/log", () => ({
	createBackendLog: () => ({ info: logInfo, warn: vi.fn(), error: vi.fn() }),
	order: { catering: { confirmed: "order.catering.confirmed" } },
}));

vi.mock("./clients", () => ({ supabase: {} }));

const { confirmOrder } = await import("./confirmOrder");

const { STAGING, PENDING, COMPLETED, CANCELLED, REQUESTED, CONFIRMED } = ORDER_STORE_CONSTANTS.ORDER_STATUS;

function order(overrides: Partial<Order> = {}): Order {
	return {
		order_id: 1,
		location_id: 10,
		order_status: REQUESTED,
		is_catering: true,
		...overrides,
	} as Order;
}

const manager: Access = {
	type: "dashboard",
	userId: "u1",
	portalRole: null,
	franchiseIds: [1],
	locationIds: [10],
	franchises: { 1: { role: "manager" } },
};

const staff: Access = {
	type: "dashboard",
	userId: "u2",
	portalRole: null,
	franchiseIds: [1],
	locationIds: [10],
	franchises: { 1: { role: "staff" } },
};

const device: Access = { type: "device", franchiseIds: [1], locationIds: [10], deviceId: 5, platform: "pos" };

beforeEach(() => {
	chargeCateringOrder.mockReset().mockResolvedValue({ paymentIntentId: "pi_1" });
	updateOrder.mockReset();
	logInfo.mockReset();
});

describe("confirmOrder", () => {
	it("rejects a caller without catering.confirm", async () => {
		const result = await confirmOrder(order(), staff);
		expect(result).toEqual({ status: 403, body: { error: "Forbidden" } });
		expect(chargeCateringOrder).not.toHaveBeenCalled();
	});

	it("rejects with no access at all — a stray/expired token resolves to undefined", async () => {
		const result = await confirmOrder(order(), undefined);
		expect(result.status).toBe(403);
	});

	it("refuses a cancelled order", async () => {
		const result = await confirmOrder(order({ order_status: CANCELLED }), manager);
		expect(result).toEqual({ status: 400, body: { error: "Cannot confirm a cancelled or completed order" } });
	});

	it("refuses a completed order", async () => {
		const result = await confirmOrder(order({ order_status: COMPLETED }), manager);
		expect(result.status).toBe(400);
	});

	it("is a no-op, not a double charge, on an already-promoted catering order", async () => {
		const result = await confirmOrder(order({ order_status: CONFIRMED }), manager);
		expect(result).toEqual({ status: 200, body: { success: true } });
		expect(chargeCateringOrder).not.toHaveBeenCalled();
	});

	it("charges and emits via:dashboard+userId for a dashboard caller", async () => {
		const result = await confirmOrder(order(), manager);
		expect(result).toEqual({ status: 200, body: { success: true, paymentIntentId: "pi_1" } });
		expect(logInfo).toHaveBeenCalledWith(
			"order.catering.confirmed",
			expect.objectContaining({ via: "dashboard", userId: "u1" }),
		);
	});

	it("relays a failed charge as a 402 carrying Stripe's reason, without emitting confirmed", async () => {
		chargeCateringOrder.mockResolvedValueOnce({
			error: "Payment failed: Your card was declined.",
			code: "card_declined",
			declineCode: "fraudulent",
		});
		const result = await confirmOrder(order(), manager);
		expect(result).toEqual({
			status: 402,
			body: { error: "Payment failed: Your card was declined.", code: "card_declined", declineCode: "fraudulent" },
		});
		expect(logInfo).not.toHaveBeenCalled();
	});

	it("emits via:pos+deviceId for a device caller — a token resolved to a real user always types as dashboard", async () => {
		await confirmOrder(order(), device);
		expect(logInfo).toHaveBeenCalledWith(
			"order.catering.confirmed",
			expect.objectContaining({ via: "pos", deviceId: 5 }),
		);
	});

	it("promotes a non-catering order to PENDING without charging", async () => {
		const result = await confirmOrder(order({ is_catering: false, order_status: STAGING }), manager);
		expect(result).toEqual({ status: 200, body: { success: true } });
		expect(chargeCateringOrder).not.toHaveBeenCalled();
		expect(updateOrder).toHaveBeenCalledWith(1, { order_status: PENDING }, {});
	});

	it("is a no-op on an already-promoted non-catering order", async () => {
		const result = await confirmOrder(order({ is_catering: false, order_status: PENDING }), manager);
		expect(result).toEqual({ status: 200, body: { success: true } });
		expect(updateOrder).not.toHaveBeenCalled();
	});
});
