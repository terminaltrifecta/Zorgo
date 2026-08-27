import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import type { AppEnv } from "../middleware/auth";

const resolveOrderAccess = vi.fn();
vi.mock("@zorgo/backend/orders/access", () => ({ resolveOrderAccess }));

const FIXED_ORDER = { order_id: 7, location_id: 10 };
const fetchOrder = vi.fn(async (): Promise<typeof FIXED_ORDER | null> => FIXED_ORDER);
vi.mock("@zorgo/backend/orders/fetch", () => ({ fetchOrder }));

const confirmOrder = vi.fn();
vi.mock("../../lib/confirmOrder", () => ({ confirmOrder }));

const franchiseOfLocation = vi.fn(async () => 1);
vi.mock("../../lib/locations", () => ({ franchiseOfLocation }));

const FIXED_DETAILED_ORDER = { ...FIXED_ORDER, events: [], actorNames: undefined };
const attachOrderDetail = vi.fn(async () => FIXED_DETAILED_ORDER);
vi.mock("@zorgo/backend/orders/detail", () => ({ attachOrderDetail }));

const redisStore = new Map<string, number>();
vi.mock("../../lib/clients", () => ({
	redis: {
		incr: vi.fn(async (key: string) => {
			const next = (redisStore.get(key) ?? 0) + 1;
			redisStore.set(key, next);
			return next;
		}),
		expire: vi.fn(),
	},
}));

const cateringRoute = (await import("./catering")).default;
const app = new Hono<AppEnv>();
app.route("/catering", cateringRoute);

function confirm(token: unknown, ip = "1.1.1.1") {
	return app.request("/catering/confirm", {
		method: "POST",
		headers: { "content-type": "application/json", "x-forwarded-for": ip },
		body: JSON.stringify({ token }),
	});
}

function orderAccess(orderId: number | string, token: unknown, ip = "1.1.1.1") {
	return app.request(`/catering/order/${orderId}?token=${token}`, {
		headers: { "x-forwarded-for": ip },
	});
}

beforeEach(() => {
	resolveOrderAccess.mockReset();
	fetchOrder.mockReset().mockResolvedValue(FIXED_ORDER);
	confirmOrder.mockReset();
	franchiseOfLocation.mockReset().mockResolvedValue(1);
	attachOrderDetail.mockReset().mockResolvedValue(FIXED_DETAILED_ORDER);
});

describe("POST /catering/confirm", () => {
	it("401s an unresolvable token without touching confirmOrder", async () => {
		resolveOrderAccess.mockResolvedValueOnce(null);

		const res = await confirm("bad-token", "2.2.2.2");

		expect(res.status).toBe(401);
		expect(fetchOrder).not.toHaveBeenCalled();
		expect(confirmOrder).not.toHaveBeenCalled();
	});

	it("401s when the token's order no longer exists", async () => {
		resolveOrderAccess.mockResolvedValueOnce({ orderId: 999, access: {} });
		fetchOrder.mockResolvedValueOnce(null);

		const res = await confirm("tok", "3.3.3.3");

		expect(res.status).toBe(401);
		expect(confirmOrder).not.toHaveBeenCalled();
	});

	it("peeks the token (not a consuming read) and delegates to the shared confirmOrder", async () => {
		const access = { type: "dashboard", userId: "u1", franchiseIds: [1], locationIds: [10] };
		resolveOrderAccess.mockResolvedValueOnce({ orderId: 7, access });
		confirmOrder.mockResolvedValueOnce({ status: 200, body: { success: true, paymentIntentId: "pi_1" } });

		const res = await confirm("tok", "4.4.4.4");
		const json = await res.json();

		expect(resolveOrderAccess).toHaveBeenCalledWith(expect.anything(), "tok");
		expect(fetchOrder).toHaveBeenCalledWith(7);
		expect(confirmOrder).toHaveBeenCalledWith(FIXED_ORDER, access);
		expect(res.status).toBe(200);
		expect(json).toEqual({ success: true, paymentIntentId: "pi_1" });
	});

	it("relays confirmOrder's own rejection (e.g. no catering.confirm) rather than reinterpreting it", async () => {
		resolveOrderAccess.mockResolvedValueOnce({ orderId: 7, access: {} });
		confirmOrder.mockResolvedValueOnce({ status: 403, body: { error: "Forbidden" } });

		const res = await confirm("tok", "5.5.5.5");

		expect(res.status).toBe(403);
	});

	it("429s an IP past the confirm rate limit", async () => {
		resolveOrderAccess.mockResolvedValue({ orderId: 7, access: {} });
		confirmOrder.mockResolvedValue({ status: 200, body: { success: true } });

		const ip = "6.6.6.6";
		for (let i = 0; i < 10; i++) {
			expect((await confirm("tok", ip)).status).not.toBe(429);
		}
		expect((await confirm("tok", ip)).status).toBe(429);
	});
});

describe("GET /catering/order/:orderId", () => {
	it("401s an unresolvable token", async () => {
		resolveOrderAccess.mockResolvedValueOnce(null);

		const res = await orderAccess(7, "bad", "10.0.0.1");

		expect(res.status).toBe(401);
		expect(fetchOrder).not.toHaveBeenCalled();
	});

	it("401s a token whose embedded orderId doesn't match the route — no reusing one order's link on another", async () => {
		resolveOrderAccess.mockResolvedValueOnce({ orderId: 999, access: {} });

		const res = await orderAccess(7, "tok", "10.0.0.2");

		expect(res.status).toBe(401);
		expect(fetchOrder).not.toHaveBeenCalled();
	});

	it("404s when the order no longer exists", async () => {
		resolveOrderAccess.mockResolvedValueOnce({ orderId: 7, access: {} });
		fetchOrder.mockResolvedValueOnce(null);

		const res = await orderAccess(7, "tok", "10.0.0.3");

		expect(res.status).toBe(404);
	});

	it("a customer token (no capabilities) reads the order with an empty capability list — read-only, nothing actionable", async () => {
		resolveOrderAccess.mockResolvedValueOnce({
			orderId: 7,
			access: { franchises: {}, franchiseIds: [], locationIds: [] },
		});

		const res = await orderAccess(7, "tok", "10.0.0.4");
		const json = await res.json();

		expect(res.status).toBe(200);
		expect(json.capabilities).toEqual([]);
		expect(json.order).toEqual(FIXED_DETAILED_ORDER);
	});

	it("a staff token resolved to catering.confirm gets it back in the capability list", async () => {
		resolveOrderAccess.mockResolvedValueOnce({
			orderId: 7,
			access: {
				type: "dashboard",
				userId: "u1",
				franchiseIds: [1],
				locationIds: [10],
				franchises: { 1: { role: "owner" } },
			},
		});

		const res = await orderAccess(7, "tok", "10.0.0.5");
		const json = await res.json();

		expect(res.status).toBe(200);
		expect(json.capabilities).toEqual(["catering.confirm"]);
	});

	it("429s an IP past the order-access rate limit, independent of the confirm limiter", async () => {
		resolveOrderAccess.mockResolvedValue({ orderId: 7, access: {} });

		const ip = "10.0.0.6";
		for (let i = 0; i < 10; i++) {
			expect((await orderAccess(7, "tok", ip)).status).not.toBe(429);
		}
		expect((await orderAccess(7, "tok", ip)).status).toBe(429);
	});
});
