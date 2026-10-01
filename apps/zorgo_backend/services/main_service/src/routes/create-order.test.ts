import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { ORDER_STORE_CONSTANTS, type Access } from "@zorgo/universal";
import type { AppEnv } from "../middleware/auth";

const live = vi.hoisted(() => ({ location: null as unknown }));

vi.mock("../../lib/locations", () => ({
	fetchLiveLocation: vi.fn(async () => live.location),
	franchiseOfLocation: vi.fn(async () => 1),
}));

vi.mock("../../lib/utils", () => ({
	processNewOrder: vi.fn(async (order: any) => ({
		...order,
		order_id: 77,
		customer: { customer_id: 5 },
		time_placed: "2026-10-01T12:00:00.000Z",
		total: 1000,
		subtotal: 900,
		tax: 100,
	})),
	linkAnonToCustomer: vi.fn(async () => {}),
}));

vi.mock("../../lib/clients", () => ({ supabase: {} }));
vi.mock("@zorgo/backend", () => ({ trackServerInteraction: vi.fn() }));
vi.mock("@zorgo/backend/messaging", () => ({ updateCustomerBehaviorTraits: vi.fn(async () => {}) }));
vi.mock("@zorgo/backend/log", () => ({ order: { placed: "order.placed" } }));
vi.mock("../server", () => ({
	log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
	event: { info: vi.fn(), context: vi.fn() },
}));

const { processNewOrder } = await import("../../lib/utils");
const createOrderRoute = (await import("./create-order")).default;
const app = new Hono<AppEnv>();
app.use("*", async (c, next) => {
	const raw = c.req.header("x-test-auth");
	c.set("auth", raw ? (JSON.parse(raw) as Access) : undefined);
	return next();
});
app.route("/create-order", createOrderRoute);

const { DELIVERY, TAKEOUT } = ORDER_STORE_CONSTANTS.ORDER_TYPE;
const site: Access = { type: "site", franchiseIds: [1], locationIds: [10] };
const pos: Access = { type: "device", platform: "pos", deviceId: 3, franchiseIds: [1], locationIds: [10] };

function place(auth: Access, overrides: Record<string, unknown> = {}) {
	return app.request("/create-order", {
		method: "POST",
		headers: { "content-type": "application/json", "x-test-auth": JSON.stringify(auth) },
		body: JSON.stringify({
			order: {
				location_id: 10,
				method_id: 2,
				type_id: TAKEOUT,
				items: [{ item_id: 1, quantity: 1 }],
				customer: { first_name: "Sam" },
				...overrides,
			},
		}),
	});
}

beforeEach(() => {
	vi.mocked(processNewOrder).mockClear();
	live.location = { location_id: 10, name: "Mavericks", force_close: false, delivery_paused: false };
});

describe("POST /create-order intake switches", () => {
	it("takes a website order at an open location", async () => {
		const res = await place(site);
		expect(res.status).toBe(200);
		expect(processNewOrder).toHaveBeenCalledOnce();
	});

	it("409s a website order once the store is force-closed, before anything is written", async () => {
		live.location = { ...(live.location as object), force_close: true };

		const res = await place(site);

		expect(res.status).toBe(409);
		expect(await res.json()).toEqual({ error: "Mavericks isn't accepting orders right now." });
		expect(processNewOrder).not.toHaveBeenCalled();
	});

	it("409s a website delivery order while delivery is paused, but not a pickup", async () => {
		live.location = { ...(live.location as object), delivery_paused: true };

		const delivery = await place(site, { type_id: DELIVERY });
		expect(delivery.status).toBe(409);
		expect((await delivery.json()).error).toMatch(/isn't taking delivery orders/);

		const pickup = await place(site, { type_id: TAKEOUT });
		expect(pickup.status).toBe(200);
	});

	it("still takes a POS order while force-closed — staff ring up walk-ins regardless", async () => {
		live.location = { ...(live.location as object), force_close: true };

		const res = await place(pos, { method_id: ORDER_STORE_CONSTANTS.POS_METHOD_ID });

		expect(res.status).toBe(200);
		expect(processNewOrder).toHaveBeenCalledOnce();
	});

	it("does not let a website token skip the check by claiming the POS method", async () => {
		live.location = { ...(live.location as object), force_close: true };

		const res = await place(site, { method_id: ORDER_STORE_CONSTANTS.POS_METHOD_ID });

		expect(res.status).toBe(409);
	});

	it("404s an order for a location that doesn't exist", async () => {
		live.location = null;
		expect((await place(site)).status).toBe(404);
		expect(processNewOrder).not.toHaveBeenCalled();
	});
});
