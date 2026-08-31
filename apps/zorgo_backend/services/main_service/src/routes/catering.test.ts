import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import type { AppEnv } from "../middleware/auth";

const resolveOrderAccess = vi.fn();
const mintOrderToken = vi.fn(async () => "minted-token");
vi.mock("@zorgo/backend/orders/access", () => ({ resolveOrderAccess, mintOrderToken }));

const FIXED_ORDER = { order_id: 7, location_id: 10, items: [] };
const fetchOrder = vi.fn(async (): Promise<typeof FIXED_ORDER | null> => FIXED_ORDER);
vi.mock("@zorgo/backend/orders/fetch", () => ({ fetchOrder }));

const confirmOrder = vi.fn();
vi.mock("../../lib/confirmOrder", () => ({ confirmOrder }));

const franchiseOfLocation = vi.fn(async () => 1);
const fetchFranchise = vi.fn(async () => ({ franchise_id: 1, name: "Test Franchise" }));
vi.mock("../../lib/locations", () => ({ franchiseOfLocation, fetchFranchise }));

const generateOrderPdf = vi.fn(async (_order?: unknown, _franchise?: unknown, _options?: unknown) =>
	Buffer.from("pdf"),
);
vi.mock("@zorgo/backend", () => ({
	generateOrderPdf,
	ORDER_PDF_RECEIPT: { eventDetails: false, items: true, addOns: true, components: false, pricing: true },
}));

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

function orderPdf(orderId: number | string, query: string, ip = "1.1.1.1") {
	return app.request(`/catering/order/${orderId}/pdf?${query}`, {
		headers: { "x-forwarded-for": ip },
	});
}

beforeEach(() => {
	resolveOrderAccess.mockReset();
	fetchOrder.mockReset().mockResolvedValue(FIXED_ORDER);
	confirmOrder.mockReset();
	franchiseOfLocation.mockReset().mockResolvedValue(1);
	fetchFranchise.mockReset().mockResolvedValue({ franchise_id: 1, name: "Test Franchise" });
	attachOrderDetail.mockReset().mockResolvedValue(FIXED_DETAILED_ORDER);
	generateOrderPdf.mockClear();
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

describe("GET /catering/order/:orderId/pdf", () => {
	it("401s an unresolvable token", async () => {
		resolveOrderAccess.mockResolvedValueOnce(null);

		const res = await orderPdf(7, "token=bad", "11.0.0.1");

		expect(res.status).toBe(401);
		expect(fetchOrder).not.toHaveBeenCalled();
		expect(generateOrderPdf).not.toHaveBeenCalled();
	});

	it("401s a token whose embedded orderId doesn't match the route", async () => {
		resolveOrderAccess.mockResolvedValueOnce({ orderId: 999, access: {} });

		const res = await orderPdf(7, "token=tok", "11.0.0.2");

		expect(res.status).toBe(401);
		expect(generateOrderPdf).not.toHaveBeenCalled();
	});

	it("404s when the order no longer exists", async () => {
		resolveOrderAccess.mockResolvedValueOnce({ orderId: 7, access: {} });
		fetchOrder.mockResolvedValueOnce(null);

		const res = await orderPdf(7, "token=tok", "11.0.0.3");

		expect(res.status).toBe(404);
		expect(generateOrderPdf).not.toHaveBeenCalled();
	});

	it("streams the receipt PDF for a valid token, ignoring any requested variant", async () => {
		resolveOrderAccess.mockResolvedValueOnce({ orderId: 7, access: {} });

		const res = await orderPdf(7, "token=tok&variant=brief", "11.0.0.4");

		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toBe("application/pdf");
		expect(generateOrderPdf).toHaveBeenCalledTimes(1);
		expect(generateOrderPdf.mock.calls[0]![2]).toMatchObject({
			sections: { eventDetails: false, components: false },
		});
	});

	it("429s an IP past the pdf rate limit", async () => {
		resolveOrderAccess.mockResolvedValue({ orderId: 7, access: {} });

		const ip = "11.0.0.5";
		for (let i = 0; i < 10; i++) {
			expect((await orderPdf(7, "token=tok", ip)).status).not.toBe(429);
		}
		expect((await orderPdf(7, "token=tok", ip)).status).toBe(429);
	});
});

describe("POST /catering/order/:orderId/link", () => {
	const EMAIL = "jane@example.com";

	function link(orderId: number | string, body: unknown, ip = "9.9.9.9") {
		return app.request(`/catering/order/${orderId}/link`, {
			method: "POST",
			headers: { "content-type": "application/json", "x-forwarded-for": ip },
			body: JSON.stringify(body),
		});
	}

	const placedOrder = (overrides: Record<string, unknown> = {}) => ({
		...FIXED_ORDER,
		customer: { email: EMAIL },
		time_placed: new Date(),
		...overrides,
	});

	beforeEach(() => {
		mintOrderToken.mockClear();
		fetchOrder.mockResolvedValue(placedOrder() as any);
	});

	it("mints a customer token for the order that was just placed", async () => {
		const res = await link(7, { email: EMAIL });
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ token: "minted-token" });
		// The customer form — no userId — so the page resolves read-only.
		expect(mintOrderToken).toHaveBeenCalledWith(expect.anything(), 7);
	});

	it("matches the email case- and whitespace-insensitively", async () => {
		const res = await link(7, { email: "  JANE@Example.com " }, "9.9.9.8");
		expect(res.status).toBe(200);
	});

	// The enumeration guard: knowing an order id is not enough.
	it("404s when the email is not the one on the order", async () => {
		const res = await link(7, { email: "someone.else@example.com" }, "9.9.9.7");
		expect(res.status).toBe(404);
		expect(mintOrderToken).not.toHaveBeenCalled();
	});

	it("404s for an order placed outside the link window", async () => {
		fetchOrder.mockResolvedValue(
			placedOrder({ time_placed: new Date(Date.now() - 60 * 60 * 1000) }) as any,
		);
		const res = await link(7, { email: EMAIL }, "9.9.9.6");
		expect(res.status).toBe(404);
		expect(mintOrderToken).not.toHaveBeenCalled();
	});

	// Same status and body as a wrong email, so the two can't be told apart.
	it("404s for an order that does not exist", async () => {
		fetchOrder.mockResolvedValue(null);
		const res = await link(999, { email: EMAIL }, "9.9.9.5");
		expect(res.status).toBe(404);
	});

	it("400s without a valid email", async () => {
		expect((await link(7, {}, "9.9.9.4")).status).toBe(400);
		expect((await link(7, { email: "nope" }, "9.9.9.3")).status).toBe(400);
	});

	it("rate limits by IP", async () => {
		const ip = "9.9.9.1";
		for (let i = 0; i < 10; i++) await link(7, { email: EMAIL }, ip);
		expect((await link(7, { email: EMAIL }, ip)).status).toBe(429);
	});
});
