import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import type { Access } from "@zorgo/universal";
import type { AppEnv } from "../middleware/auth";

const db = vi.hoisted(() => ({
	updates: [] as { patch: unknown; locationId: unknown }[],
	result: { data: null as unknown, error: null as unknown },
}));

vi.mock("../../lib/clients", () => ({
	supabase: {
		from: vi.fn(() => {
			const pending: { patch?: unknown; locationId?: unknown } = {};
			const q: any = {
				update: vi.fn((patch: unknown) => ((pending.patch = patch), q)),
				eq: vi.fn((_col: string, value: unknown) => ((pending.locationId = value), q)),
				select: vi.fn(() => q),
				maybeSingle: vi.fn(async () => {
					db.updates.push(pending as { patch: unknown; locationId: unknown });
					return db.result;
				}),
			};
			return q;
		}),
	},
}));

vi.mock("../server", () => ({
	log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const locationsRoute = (await import("./locations")).default;
const app = new Hono<AppEnv>();
app.use("*", async (c, next) => {
	const raw = c.req.header("x-test-auth");
	c.set("auth", raw ? (JSON.parse(raw) as Access) : undefined);
	return next();
});
app.route("/locations", locationsRoute);

function patch(locationId: number | string, body: unknown, auth?: Access) {
	const headers: Record<string, string> = { "content-type": "application/json" };
	if (auth) headers["x-test-auth"] = JSON.stringify(auth);
	return app.request(`/locations/${locationId}/status`, {
		method: "PATCH",
		headers,
		body: JSON.stringify(body),
	});
}

const pos: Access = { type: "device", platform: "pos", deviceId: 3, franchiseIds: [1], locationIds: [10] };
const kiosk: Access = { type: "device", platform: "kiosk", deviceId: 4, franchiseIds: [1], locationIds: [10] };
const site: Access = { type: "site", franchiseIds: [1], locationIds: [10] };
const manager: Access = {
	type: "dashboard",
	userId: "u1",
	portalRole: null,
	franchiseIds: [1],
	locationIds: [10],
	franchises: { "1": { role: "manager" } },
};

beforeEach(() => {
	db.updates = [];
	db.result = { data: { location_id: 10, name: "Mavericks", force_close: true }, error: null };
});

describe("PATCH /locations/:locationId/status", () => {
	it("lets a POS at the location force-close it and returns the saved row", async () => {
		const res = await patch(10, { force_close: true }, pos);

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			data: { location_id: 10, name: "Mavericks", force_close: true },
		});
		expect(db.updates).toEqual([{ patch: { force_close: true }, locationId: 10 }]);
	});

	it("writes only the switch that was sent", async () => {
		await patch(10, { delivery_paused: true }, pos);
		expect(db.updates[0]?.patch).toEqual({ delivery_paused: true });
	});

	it("lets a dashboard user with access to the location flip it", async () => {
		const res = await patch(10, { force_close: false }, manager);
		expect(res.status).toBe(200);
	});

	it("refuses a website token even though it carries the location id", async () => {
		const res = await patch(10, { force_close: true }, site);
		expect(res.status).toBe(403);
		expect(db.updates).toEqual([]);
	});

	it("refuses a kiosk — it sits in front of customers", async () => {
		const res = await patch(10, { force_close: true }, kiosk);
		expect(res.status).toBe(403);
		expect(db.updates).toEqual([]);
	});

	it("refuses a POS from another location, and an unauthenticated caller", async () => {
		const elsewhere: Access = { ...pos, franchiseIds: [2], locationIds: [99] };
		expect((await patch(10, { force_close: true }, elsewhere)).status).toBe(403);
		expect((await patch(10, { force_close: true })).status).toBe(403);
		expect(db.updates).toEqual([]);
	});

	it("400s an empty patch, an unknown field, and a non-boolean value", async () => {
		expect((await patch(10, {}, pos)).status).toBe(400);
		expect((await patch(10, { name: "Renamed" }, pos)).status).toBe(400);
		expect((await patch(10, { force_close: "yes" }, pos)).status).toBe(400);
		expect(db.updates).toEqual([]);
	});

	it("400s a malformed location id", async () => {
		expect((await patch("abc", { force_close: true }, pos)).status).toBe(400);
	});

	it("404s when no row matched", async () => {
		db.result = { data: null, error: null };
		expect((await patch(10, { force_close: true }, pos)).status).toBe(404);
	});
});
