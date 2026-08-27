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

beforeEach(() => {
	resolveOrderAccess.mockReset();
	fetchOrder.mockReset().mockResolvedValue(FIXED_ORDER);
	confirmOrder.mockReset();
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
