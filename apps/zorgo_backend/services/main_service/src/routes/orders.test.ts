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
	fetchFranchise: vi.fn(async (franchiseId: number) => ({ franchise_id: franchiseId, name: "Test Franchise" })),
}));

const generateOrderPdf = vi.fn(async (_order?: unknown, _franchise?: unknown, _options?: unknown) =>
	Buffer.from("pdf"),
);
vi.mock("@zorgo/backend", () => ({
	generateOrderPdf,
	ORDER_PDF_BRIEF: { eventDetails: true, items: true, addOns: true, components: true, pricing: true },
	ORDER_PDF_RECEIPT: { eventDetails: false, items: true, addOns: true, components: false, pricing: true },
}));

function chain(result: { data?: unknown[]; count?: number; error: null }) {
	const q: any = {};
	for (const m of ["select", "or", "in", "eq", "neq", "ilike", "order", "range", "limit", "update", "throwOnError"]) {
		q[m] = vi.fn(() => q);
	}
	q.then = (resolve: (v: unknown) => void) => resolve(result);
	return q;
}

/** Every query built against `orders`, so a test can assert what was filtered.
 *  `lookups` is what the customer/location name searches resolve to. */
const built = vi.hoisted(() => ({
	orderQueries: [] as any[],
	lookups: { customers: [] as { customer_id: number }[], locations: [] as { location_id: number }[] },
	/** Consumed in order by successive `from("orders")` calls; falls back when empty. */
	orderResults: [] as any[],
}));

vi.mock("../../lib/clients", () => ({
	supabase: {
		from: vi.fn((table: string) => {
			if (table === "customers") return chain({ data: built.lookups.customers, error: null });
			if (table === "locations") return chain({ data: built.lookups.locations, error: null });
			if (table === "events") return chain({ data: [], error: null });
			// orders — first call (row select) wants `data`, count call wants `count`.
			const q = chain(built.orderResults.shift() ?? { data: [], count: 0, error: null });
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
	order: {
		catering: { confirmed: "order.catering.confirmed" },
		canceled: "order.canceled",
		rescheduled: "order.rescheduled",
	},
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
const { event } = await import("../server");
const { orderTimeRequestedToDbTimestamptz } = await import("../../lib/utils");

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

	describe("sorting", () => {
		it("defaults to newest first", async () => {
			built.orderQueries.length = 0;
			const res = await req("/orders?franchiseId=1", ownerAtOne);

			expect(res.status).toBe(200);
			expect(built.orderQueries[0]!.order).toHaveBeenCalledWith("time_placed", {
				ascending: false,
				nullsFirst: false,
			});
		});

		it("honours an explicit column and direction", async () => {
			built.orderQueries.length = 0;
			const res = await req(
				"/orders?franchiseId=1&sortBy=order_code&sortDir=asc",
				ownerAtOne,
			);

			expect(res.status).toBe(200);
			expect(built.orderQueries[0]!.order).toHaveBeenCalledWith("order_code", {
				ascending: true,
				nullsFirst: false,
			});
		});

		// Rows sharing a sort value have no inherent order, so paging without a
		// tiebreaker can show the same row twice and never show another at all.
		it("always adds order_id as a tiebreaker", async () => {
			built.orderQueries.length = 0;
			const res = await req("/orders?franchiseId=1&sortBy=total", ownerAtOne);

			expect(res.status).toBe(200);
			expect(built.orderQueries[0]!.order).toHaveBeenCalledWith("order_id", {
				ascending: false,
			});
		});

		// An unvalidated sort column reaches postgrest as raw text.
		it("400s a column outside the allowlist", async () => {
			const res = await req("/orders?franchiseId=1&sortBy=customers.email", ownerAtOne);
			expect(res.status).toBe(400);
		});

		it("400s a direction that is neither asc nor desc", async () => {
			const res = await req("/orders?franchiseId=1&sortDir=sideways", ownerAtOne);
			expect(res.status).toBe(400);
		});
	});

	describe("search spans code, customer, location and status", () => {
		/** The or() expression the orders query was narrowed by. */
		const searchExpr = () =>
			built.orderQueries[0]!.or.mock.calls
				.map(([expr]: [string]) => expr)
				.find((expr: string) => expr.includes("order_code.ilike"));

		beforeEach(() => {
			built.lookups.customers = [];
			built.lookups.locations = [];
		});

		it("always matches on order code", async () => {
			built.orderQueries.length = 0;
			const res = await req("/orders?franchiseId=1&search=9H2", ownerAtOne);

			expect(res.status).toBe(200);
			expect(searchExpr()).toContain("order_code.ilike.*9H2*");
		});

		it("folds in customers whose name matched", async () => {
			built.lookups.customers = [{ customer_id: 4 }, { customer_id: 9 }];
			built.orderQueries.length = 0;
			const res = await req("/orders?franchiseId=1&search=casey", ownerAtOne);

			expect(res.status).toBe(200);
			expect(searchExpr()).toContain("customer_id.in.(4,9)");
		});

		it("folds in locations whose name matched", async () => {
			built.lookups.locations = [{ location_id: 10 }];
			built.orderQueries.length = 0;
			const res = await req("/orders?franchiseId=1&search=warren", ownerAtOne);

			expect(res.status).toBe(200);
			expect(searchExpr()).toContain("location_id.in.(10)");
		});

		// "paid" is a label, not a column value — it has to resolve to every code whose
		// name contains it, which is PAID and PARTIALLY_PAID both.
		it("resolves a status label to its codes", async () => {
			built.orderQueries.length = 0;
			const res = await req("/orders?franchiseId=1&search=paid", ownerAtOne);

			expect(res.status).toBe(200);
			const expr = searchExpr()!;
			expect(expr).toContain(String(ORDER_STORE_CONSTANTS.ORDER_STATUS.PAID));
			expect(expr).toContain(String(ORDER_STORE_CONSTANTS.ORDER_STATUS.PARTIALLY_PAID));
		});

		it("never resolves a label to STAGING, which the list excludes anyway", async () => {
			built.orderQueries.length = 0;
			const res = await req("/orders?franchiseId=1&search=staging", ownerAtOne);

			expect(res.status).toBe(200);
			expect(searchExpr()).not.toContain("order_status.in.");
		});

		// postgrest parses the or() string itself, so a term carrying its syntax would
		// otherwise open predicates of the caller's choosing.
		it("strips characters that would terminate a predicate", async () => {
			built.orderQueries.length = 0;
			const res = await req(
				`/orders?franchiseId=1&search=${encodeURIComponent("a),order_status.eq.10,(b")}`,
				ownerAtOne,
			);

			expect(res.status).toBe(200);
			const expr = searchExpr()!;
			expect(expr).not.toContain("order_status.eq.10");
			expect(expr).toContain("order_code.ilike.*a  order status eq 10  b*");
		});

		it("returns nothing for a term that is only punctuation", async () => {
			built.orderQueries.length = 0;
			const res = await req(
				`/orders?franchiseId=1&search=${encodeURIComponent("(),.")}`,
				ownerAtOne,
			);

			expect(res.status).toBe(200);
			expect(await res.json()).toEqual({ rows: [], total: 0, page: 1, pageSize: 20 });
			expect(built.orderQueries).toHaveLength(0);
		});

		// The old behaviour bailed out when no customer name matched, which made an
		// order-code search impossible.
		it("still searches when no customer name matches", async () => {
			built.orderQueries.length = 0;
			const res = await req("/orders?franchiseId=1&search=9H2", ownerAtOne);

			expect(res.status).toBe(200);
			expect(built.orderQueries).not.toHaveLength(0);
			expect(searchExpr()).not.toContain("customer_id.in.");
		});
	});

	// A code identifies exactly one order, so it leads page 1 and is held out of the body
	// query. Every later page then starts one row earlier — the arithmetic is where this
	// goes wrong silently, showing a row twice or skipping one.
	describe("exact order-code match leads the results", () => {
		const CODED_ROW = {
			order_id: 42,
			order_code: "9H2",
			location_id: 10,
			order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.PAID,
			time_placed: "2026-08-31T00:00:00Z",
			customers: { customer_id: 1, first_name: "A", last_name: "B" },
			charges: [],
			order_items: [],
		};

		beforeEach(() => {
			built.lookups.customers = [];
			built.lookups.locations = [];
			built.orderResults.length = 0;
		});

		it("returns the coded order first and holds it out of the body query", async () => {
			built.orderResults.push({ data: [CODED_ROW], error: null });
			built.orderQueries.length = 0;

			const res = await req("/orders?franchiseId=1&search=9H2", ownerAtOne);
			const body = (await res.json()) as { rows: { order_id: number }[] };

			expect(res.status).toBe(200);
			expect(body.rows[0]!.order_id).toBe(42);
			// [0] is the pin lookup, [1] the body query.
			expect(built.orderQueries[1]!.neq).toHaveBeenCalledWith("order_id", 42);
		});

		it("gives page 1 one fewer row to make room for the pin", async () => {
			built.orderResults.push({ data: [CODED_ROW], error: null });
			built.orderQueries.length = 0;

			await req("/orders?franchiseId=1&search=9H2", ownerAtOne);

			expect(built.orderQueries[1]!.range).toHaveBeenCalledWith(0, 18);
		});

		// Page 2 starts at global index 20, which is body index 19 once the pin holds 0.
		it("shifts later pages back by one", async () => {
			built.orderResults.push({ data: [CODED_ROW], error: null });
			built.orderQueries.length = 0;

			const res = await req("/orders?franchiseId=1&search=9H2&page=2", ownerAtOne);
			const body = (await res.json()) as { rows: unknown[] };

			expect(built.orderQueries[1]!.range).toHaveBeenCalledWith(19, 38);
			// The pin belongs to page 1 only.
			expect(body.rows).toHaveLength(0);
		});

		it("pages normally when nothing matches the code exactly", async () => {
			built.orderQueries.length = 0;

			await req("/orders?franchiseId=1&search=warren", ownerAtOne);

			expect(built.orderQueries[1]!.range).toHaveBeenCalledWith(0, 19);
			expect(built.orderQueries[1]!.neq).not.toHaveBeenCalledWith(
				"order_id",
				expect.anything(),
			);
		});

		// The count query never excluded the pin, so the pin is already inside the total.
		it("does not inflate the total", async () => {
			built.orderResults.push({ data: [CODED_ROW], error: null });
			built.orderResults.push({ data: [], error: null });
			built.orderResults.push({ count: 7, error: null });
			built.orderQueries.length = 0;

			const res = await req("/orders?franchiseId=1&search=9H2", ownerAtOne);
			const body = (await res.json()) as { total: number };

			expect(body.total).toBe(7);
		});
	});

	describe("status filter", () => {
		it("narrows to the requested statuses on every query", async () => {
			built.orderQueries.length = 0;
			const res = await req("/orders?franchiseId=1&status=7,8", ownerAtOne);

			expect(res.status).toBe(200);
			expect(built.orderQueries).not.toHaveLength(0);
			for (const query of built.orderQueries)
				expect(query.in).toHaveBeenCalledWith("order_status", [7, 8]);
		});

		it("does not filter by status when the param is absent", async () => {
			built.orderQueries.length = 0;
			const res = await req("/orders?franchiseId=1", ownerAtOne);

			expect(res.status).toBe(200);
			for (const query of built.orderQueries)
				expect(query.in).not.toHaveBeenCalledWith("order_status", expect.anything());
		});

		// Garbage in the list must not collapse into NaN and silently match nothing.
		it("ignores non-numeric entries rather than filtering on them", async () => {
			built.orderQueries.length = 0;
			const res = await req("/orders?franchiseId=1&status=7,abc", ownerAtOne);

			expect(res.status).toBe(200);
			for (const query of built.orderQueries)
				expect(query.in).toHaveBeenCalledWith("order_status", [7]);
		});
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

describe("GET /orders/:orderId/pdf", () => {
	beforeEach(() => {
		generateOrderPdf.mockClear();
	});

	it("403s a site token — same orders.view guard as /detail", async () => {
		const res = await req("/orders/1/pdf", site);
		expect(res.status).toBe(403);
		expect(generateOrderPdf).not.toHaveBeenCalled();
	});

	it("lets a franchise owner through and streams a PDF for the default (brief) variant", async () => {
		const res = await req("/orders/1/pdf", ownerAtOne);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toBe("application/pdf");
		expect(generateOrderPdf).toHaveBeenCalledTimes(1);
		expect(generateOrderPdf.mock.calls[0]![2]).toMatchObject({
			sections: { eventDetails: true, components: true },
		});
	});

	it("requests the receipt preset for ?variant=receipt", async () => {
		const res = await req("/orders/1/pdf?variant=receipt", ownerAtOne);
		expect(res.status).toBe(200);
		expect(generateOrderPdf.mock.calls[0]![2]).toMatchObject({
			sections: { eventDetails: false, components: false },
		});
	});

	it("404s when the order's franchise no longer exists", async () => {
		const { fetchFranchise } = await import("../../lib/locations");
		vi.mocked(fetchFranchise).mockResolvedValueOnce(null as any);
		const res = await req("/orders/1/pdf", ownerAtOne);
		expect(res.status).toBe(404);
		expect(generateOrderPdf).not.toHaveBeenCalled();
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

function rescheduleReq(orderId: number | string, opts: { auth?: Access; body?: unknown } = {}) {
	const headers: Record<string, string> = { "content-type": "application/json" };
	if (opts.auth) headers["x-test-auth"] = JSON.stringify(opts.auth);
	return app.request(`/orders/${orderId}/reschedule`, {
		method: "POST",
		headers,
		body: JSON.stringify(opts.body ?? { time_requested: "2026-03-01T12:15:00.000Z" }),
	});
}

describe("POST /orders/:orderId/reschedule", () => {
	beforeEach(() => {
		vi.mocked(fetchOrder).mockReset().mockResolvedValue(FIXED_ORDER as any);
		vi.mocked(orderTimeRequestedToDbTimestamptz)
			.mockReset()
			.mockReturnValueOnce("2026-03-01T12:00:00.000Z") // oldTime
			.mockReturnValueOnce("2026-03-01T12:15:00.000Z"); // newTime
		vi.mocked(event.info).mockReset();
	});

	it("403s anything but a device token", async () => {
		const res = await rescheduleReq(1, { auth: ownerAtOne });
		expect(res.status).toBe(403);
		expect(fetchOrder).not.toHaveBeenCalled();
	});

	it("400s an invalid orderId", async () => {
		const res = await rescheduleReq("nope", { auth: device });
		expect(res.status).toBe(400);
	});

	it("400s a body whose time_requested isn't a valid datetime", async () => {
		const res = await rescheduleReq(1, { auth: device, body: { time_requested: "not-a-date" } });
		expect(res.status).toBe(400);
		expect(fetchOrder).not.toHaveBeenCalled();
	});

	it("404s when the order does not exist", async () => {
		vi.mocked(fetchOrder).mockResolvedValueOnce(null);
		const res = await rescheduleReq(1, { auth: device });
		expect(res.status).toBe(404);
	});

	it("403s a device scoped to a different location", async () => {
		const otherDevice: Access = { type: "device", franchiseIds: [2], locationIds: [99], deviceId: 2, platform: "pos" };
		const res = await rescheduleReq(1, { auth: otherDevice });
		expect(res.status).toBe(403);
	});

	it("400s an order that's already cancelled", async () => {
		vi.mocked(fetchOrder).mockResolvedValueOnce({
			...FIXED_ORDER,
			order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.CANCELLED,
		} as any);
		const res = await rescheduleReq(1, { auth: device });
		expect(res.status).toBe(400);
	});

	it("updates only time_requested and updated_at, and returns the refetched order", async () => {
		built.orderQueries.length = 0;
		const res = await rescheduleReq(1, { auth: device });

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ order: FIXED_ORDER });
		const updateCall = built.orderQueries.at(-1)!.update.mock.calls[0]![0];
		expect(Object.keys(updateCall).sort()).toEqual(["time_requested", "updated_at"]);
		expect(updateCall.time_requested).toBe("2026-03-01T12:15:00.000Z");
	});

	it("fires order.rescheduled with the old and new time when the time actually changes", async () => {
		const res = await rescheduleReq(1, { auth: device });
		expect(res.status).toBe(200);
		expect(event.info).toHaveBeenCalledWith("order.rescheduled", {
			orderId: 1,
			franchiseId: 1,
			locationId: 10,
			oldTime: "2026-03-01T12:00:00.000Z",
			newTime: "2026-03-01T12:15:00.000Z",
		});
	});

	it("does not fire an event when the resolved time is unchanged", async () => {
		vi.mocked(orderTimeRequestedToDbTimestamptz).mockReset().mockReturnValue("2026-03-01T12:00:00.000Z");
		const res = await rescheduleReq(1, { auth: device });
		expect(res.status).toBe(200);
		expect(event.info).not.toHaveBeenCalled();
	});
});
