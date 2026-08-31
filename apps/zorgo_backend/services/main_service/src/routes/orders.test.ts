import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { ORDER_STORE_CONSTANTS, type Access } from "@zorgo/universal";
import type { AppEnv } from "../middleware/auth";

const FIXED_ORDER = {
	order_id: 1,
	location_id: 10,
	customer: { phone: "555" },
	items: [],
};

vi.mock("@zorgo/backend/orders/fetch", () => ({
	fetchOrder: vi.fn(async () => FIXED_ORDER),
	repriceOrder: vi.fn(async (items: unknown) => items),
}));

vi.mock("../../lib/locations", () => ({
	franchiseOfLocation: vi.fn(async (locationId: number) => (locationId === 10 ? 1 : null)),
}));

function chain(result: { data?: unknown[]; count?: number; error: null }) {
	const q: any = {};
	for (const m of ["select", "or", "in", "eq", "neq", "order", "range"]) {
		q[m] = vi.fn(() => q);
	}
	q.then = (resolve: (v: unknown) => void) => resolve(result);
	return q;
}

/** Every query built against `orders`, so a test can assert what was filtered. */
const built = vi.hoisted(() => ({ orderQueries: [] as any[] }));

vi.mock("../../lib/clients", () => ({
	supabase: {
		from: vi.fn((table: string) => {
			if (table === "customers") return chain({ data: [], error: null });
			if (table === "events") return chain({ data: [], error: null });
			// orders — first call (row select) wants `data`, count call wants `count`.
			const q = chain({ data: [], count: 0, error: null });
			built.orderQueries.push(q);
			return q;
		}),
	},
	redis: {},
}));

vi.mock("../../lib/confirmOrder", () => ({
	confirmOrder: vi.fn(async () => ({ status: 200, body: { success: true } })),
}));

vi.mock("@zorgo/backend/orders/access", () => ({
	resolveOrderAccess: vi.fn(),
}));

vi.mock("@zorgo/backend/orders/detail", () => ({
	attachOrderDetail: vi.fn(async (order: unknown) => ({ ...(order as object), events: [] })),
}));

vi.mock("@zorgo/backend/orders/status", () => ({
	markKitchenDone: vi.fn(),
	voidOrder: vi.fn(),
}));

vi.mock("@zorgo/backend/integrations/outbound", () => ({
	retractOrder: vi.fn(),
}));

vi.mock("../../lib/utils", () => ({
	resolvePromotion: vi.fn(),
	getAmountAlreadyPaid: vi.fn(),
	getSettledCharges: vi.fn(),
	getStripeAccountIdForLocation: vi.fn(),
	orderTimeRequestedToDbTimestamptz: vi.fn(),
}));

vi.mock("../../lib/refunds", () => ({
	processCardRefund: vi.fn(),
}));

vi.mock("../../lib/cateringCharge", () => ({
	chargeCateringOrder: vi.fn(),
}));

vi.mock("../server", () => ({
	log: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
	event: { info: vi.fn(), error: vi.fn() },
}));

vi.mock("@zorgo/backend/log", () => ({
	order: { catering: { confirmed: "order.catering.confirmed" }, canceled: "order.canceled" },
	createBackendLog: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
}));

vi.mock("@zorgo/universal", async () => {
	const actual = await vi.importActual<typeof import("@zorgo/universal")>("@zorgo/universal");
	return {
		...actual,
		getLocationsForFranchise: vi.fn(async (franchiseId: number) => (franchiseId === 1 ? [10] : [])),
	};
});

const { confirmOrder } = await import("../../lib/confirmOrder");
const { resolveOrderAccess } = await import("@zorgo/backend/orders/access");
const { fetchOrder } = await import("@zorgo/backend/orders/fetch");

const ordersRoute = (await import("./orders")).default;
const app = new Hono<AppEnv>();
app.use("*", async (c, next) => {
	const raw = c.req.header("x-test-auth");
	c.set("auth", raw ? (JSON.parse(raw) as Access) : undefined);
	return next();
});
app.route("/orders", ordersRoute);

function req(path: string, auth?: Access) {
	const headers: Record<string, string> = {};
	if (auth) headers["x-test-auth"] = JSON.stringify(auth);
	return app.request(path, { headers });
}

const site: Access = { type: "site", franchiseIds: [1], locationIds: [10] };
const device: Access = { type: "device", franchiseIds: [1], locationIds: [10], deviceId: 1, platform: "pos" };
const ownerAtOne: Access = {
	type: "dashboard",
	userId: "u1",
	portalRole: null,
	franchiseIds: [1],
	locationIds: [10],
	franchises: { 1: { role: "owner" } },
};
const repGlobal: Access = {
	type: "dashboard",
	userId: "u2",
	portalRole: "rep",
	franchiseIds: [],
	locationIds: [],
	franchises: {},
};

describe("GET /orders", () => {
	it("403s a site token with no query params — the unauthenticated-read hole", async () => {
		const res = await req("/orders", site);
		expect(res.status).toBe(403);
	});

	it("403s a site token pinned to its own franchise — capability, not just tenant reach", async () => {
		const res = await req("/orders?franchiseId=1", site);
		expect(res.status).toBe(403);
	});

	it("403s a site token pinned to its own location", async () => {
		const res = await req("/orders?locationId=10", site);
		expect(res.status).toBe(403);
	});

	it("lets a device token through with no params — unaffected by the capability gate", async () => {
		const res = await req("/orders", device);
		expect(res.status).toBe(200);
	});

	it("lets a franchise owner through, scoped by franchiseId", async () => {
		const res = await req("/orders?franchiseId=1", ownerAtOne);
		expect(res.status).toBe(200);
	});

	it("lets a franchise owner through, scoped by locationId (grant resolved via franchiseOfLocation)", async () => {
		const res = await req("/orders?locationId=10", ownerAtOne);
		expect(res.status).toBe(200);
	});

	it("lets a global portal rep through with no params, now that rep holds orders.view", async () => {
		const res = await req("/orders", repGlobal);
		expect(res.status).toBe(200);
	});

	it("403s with no auth at all — authorize(undefined, …) fails closed", async () => {
		const res = await req("/orders");
		expect(res.status).toBe(403);
	});

	// A STAGING row is an unsubmitted cart. Asserted on every query the request builds,
	// not just the row read: a count that includes carts pages the list past its own rows.
	it("excludes STAGING rows from both the page and the total", async () => {
		built.orderQueries.length = 0;
		const res = await req("/orders?franchiseId=1", ownerAtOne);

		expect(res.status).toBe(200);
		expect(built.orderQueries).not.toHaveLength(0);
		for (const query of built.orderQueries)
			expect(query.neq).toHaveBeenCalledWith(
				"order_status",
				ORDER_STORE_CONSTANTS.ORDER_STATUS.STAGING,
			);
	});

	it("excludes QA accounts outside development", async () => {
		built.orderQueries.length = 0;
		const res = await req("/orders?franchiseId=1", ownerAtOne);

		expect(res.status).toBe(200);
		expect(built.orderQueries).not.toHaveLength(0);
		for (const query of built.orderQueries)
			expect(query.or).toHaveBeenCalledWith(
				expect.stringContaining(`customer_id.not.in.(${ORDER_STORE_CONSTANTS.TEST_CUSTOMER_IDS[0]},`),
			);
	});

	// Locally the QA accounts are the only accounts, so excluding them hides the order
	// you just placed to check that placing it worked.
	it("keeps QA accounts in development", async () => {
		const previous = process.env.NODE_ENV;
		process.env.NODE_ENV = "development";
		built.orderQueries.length = 0;

		try {
			const res = await req("/orders?franchiseId=1", ownerAtOne);
			expect(res.status).toBe(200);
			expect(built.orderQueries).not.toHaveLength(0);
			for (const query of built.orderQueries) expect(query.or).not.toHaveBeenCalled();
		} finally {
			process.env.NODE_ENV = previous;
		}
	});
});

describe("GET /orders/:orderId/detail", () => {
	it("403s a site token", async () => {
		const res = await req("/orders/1/detail", site);
		expect(res.status).toBe(403);
	});

	it("lets a device token at the order's location through", async () => {
		const res = await req("/orders/1/detail", device);
		expect(res.status).toBe(200);
	});

	it("lets a franchise owner through, via the resolved franchiseId grant", async () => {
		const res = await req("/orders/1/detail", ownerAtOne);
		expect(res.status).toBe(200);
	});

	it("lets a global portal rep through", async () => {
		const res = await req("/orders/1/detail", repGlobal);
		expect(res.status).toBe(200);
	});
});

function confirmReq(orderId: number | string, opts: { auth?: Access; body?: unknown } = {}) {
	const headers: Record<string, string> = { "content-type": "application/json" };
	if (opts.auth) headers["x-test-auth"] = JSON.stringify(opts.auth);
	return app.request(`/orders/${orderId}/confirm`, {
		method: "POST",
		headers,
		body: JSON.stringify(opts.body ?? {}),
	});
}

describe("POST /orders/:orderId/confirm", () => {
	beforeEach(() => {
		vi.mocked(confirmOrder).mockReset().mockResolvedValue({ status: 200, body: { success: true } });
		vi.mocked(resolveOrderAccess).mockReset();
		vi.mocked(fetchOrder).mockReset().mockResolvedValue(FIXED_ORDER as any);
	});

	it("400s an invalid orderId before touching any mock", async () => {
		const res = await confirmReq("nope", { auth: ownerAtOne });
		expect(res.status).toBe(400);
		expect(confirmOrder).not.toHaveBeenCalled();
	});

	it("404s when the order does not exist", async () => {
		vi.mocked(fetchOrder).mockResolvedValueOnce(null);
		const res = await confirmReq(1, { auth: ownerAtOne });
		expect(res.status).toBe(404);
		expect(confirmOrder).not.toHaveBeenCalled();
	});

	it("confirms under the session's own access when no token is in the body", async () => {
		const res = await confirmReq(1, { auth: ownerAtOne });
		expect(res.status).toBe(200);
		expect(confirmOrder).toHaveBeenCalledWith(FIXED_ORDER, ownerAtOne);
		expect(resolveOrderAccess).not.toHaveBeenCalled();
	});

	it("confirms with no session at all — confirmOrder's own authorize() call is what rejects it", async () => {
		vi.mocked(confirmOrder).mockResolvedValueOnce({ status: 403, body: { error: "Forbidden" } });
		const res = await confirmReq(1);
		expect(res.status).toBe(403);
		expect(confirmOrder).toHaveBeenCalledWith(FIXED_ORDER, undefined);
	});

	it("resolves access from a token in the body instead of the session", async () => {
		const tokenAccess: Access = { type: "dashboard", userId: "u9", franchiseIds: [1], locationIds: [10] };
		vi.mocked(resolveOrderAccess).mockResolvedValueOnce({ orderId: 1, access: tokenAccess });

		const res = await confirmReq(1, { body: { token: "tok" } });

		expect(resolveOrderAccess).toHaveBeenCalledWith(expect.anything(), "tok");
		expect(confirmOrder).toHaveBeenCalledWith(FIXED_ORDER, tokenAccess);
		expect(res.status).toBe(200);
	});

	it("401s a token whose embedded orderId doesn't match the URL — no reusing one order's link on another", async () => {
		vi.mocked(resolveOrderAccess).mockResolvedValueOnce({
			orderId: 999,
			access: { franchises: {}, franchiseIds: [], locationIds: [] },
		});

		const res = await confirmReq(1, { body: { token: "tok" } });

		expect(res.status).toBe(401);
		expect(confirmOrder).not.toHaveBeenCalled();
	});

	it("401s an unresolvable token", async () => {
		vi.mocked(resolveOrderAccess).mockResolvedValueOnce(null);
		const res = await confirmReq(1, { body: { token: "bad" } });
		expect(res.status).toBe(401);
		expect(confirmOrder).not.toHaveBeenCalled();
	});

	it("relays confirmOrder's response body and status verbatim", async () => {
		vi.mocked(confirmOrder).mockResolvedValueOnce({
			status: 400,
			body: { error: "Cannot confirm a cancelled or completed order" },
		});
		const res = await confirmReq(1, { auth: ownerAtOne });
		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: "Cannot confirm a cancelled or completed order" });
	});
});
