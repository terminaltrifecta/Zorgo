import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import type { Access } from "@zorgo/universal";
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
	for (const m of ["select", "or", "in", "eq", "order", "range"]) {
		q[m] = vi.fn(() => q);
	}
	q.then = (resolve: (v: unknown) => void) => resolve(result);
	return q;
}

vi.mock("../../lib/clients", () => ({
	supabase: {
		from: vi.fn((table: string) => {
			if (table === "customers") return chain({ data: [], error: null });
			if (table === "events") return chain({ data: [], error: null });
			// orders — first call (row select) wants `data`, count call wants `count`.
			return chain({ data: [], count: 0, error: null });
		}),
	},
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
}));

vi.mock("@zorgo/universal", async () => {
	const actual = await vi.importActual<typeof import("@zorgo/universal")>("@zorgo/universal");
	return {
		...actual,
		getLocationsForFranchise: vi.fn(async (franchiseId: number) => (franchiseId === 1 ? [10] : [])),
	};
});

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
