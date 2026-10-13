import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import type { Access } from "@zorgo/universal";
import type { AppEnv } from "../middleware/auth";

const captured = vi.hoisted(() => ({
	updates: [] as unknown[],
	row: { location_id: 10, franchise_id: 1, force_close: true } as Record<string, unknown>,
	redisDel: vi.fn(async (_key: string) => 1),
}));

vi.mock("../../lib/clients", () => ({
	supabase: {
		from: vi.fn(() => {
			const q: any = {};
			q.update = vi.fn((payload: unknown) => {
				captured.updates.push(payload);
				return q;
			});
			for (const m of ["eq", "select"]) q[m] = vi.fn(() => q);
			q.single = vi.fn(async () => ({ data: captured.row, error: null }));
			return q;
		}),
	},
	redis: { del: captured.redisDel },
}));

vi.mock("../server", () => ({
	log: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

const { supabase } = await import("../../lib/clients");
const locationsRoute = (await import("./locations")).default;

const app = new Hono<AppEnv>();
app.use("*", async (c, next) => {
	const raw = c.req.header("x-test-auth");
	c.set("auth", raw ? (JSON.parse(raw) as Access) : undefined);
	return next();
});
app.route("/locations", locationsRoute);

const deviceToken: Access = { franchiseIds: [], locationIds: [10] };

function patch(locationId: number, body: unknown, auth?: Access) {
	return app.request(`/locations/${locationId}`, {
		method: "PATCH",
		headers: {
			"content-type": "application/json",
			...(auth ? { "x-test-auth": JSON.stringify(auth) } : {}),
		},
		body: JSON.stringify(body),
	});
}

beforeEach(() => {
	captured.updates.length = 0;
	captured.redisDel.mockClear();
	captured.redisDel.mockImplementation(async () => 1);
	vi.mocked(supabase.from).mockClear();
});

describe("PATCH /locations/:locationId", () => {
	it("403s a token without access and never touches Supabase", async () => {
		const res = await patch(10, { force_close: true }, { franchiseIds: [], locationIds: [11] });
		expect(res.status).toBe(403);
		expect(supabase.from).not.toHaveBeenCalled();
	});

	it("400s on keys outside the runtime switches", async () => {
		const res = await patch(10, { force_close: true, name: "Renamed" }, deviceToken);
		expect(res.status).toBe(400);
		expect(supabase.from).not.toHaveBeenCalled();
	});

	it("writes exactly the given keys and invalidates the franchise cache", async () => {
		const res = await patch(10, { force_close: true }, deviceToken);
		expect(res.status).toBe(200);
		expect(captured.updates).toEqual([{ force_close: true }]);
		expect(captured.redisDel).toHaveBeenCalledWith("franchise:locations:public:1");
		expect(await res.json()).toEqual({ data: captured.row });
	});

	it("still 200s when Redis is down", async () => {
		captured.redisDel.mockRejectedValueOnce(new Error("ECONNREFUSED"));
		const res = await patch(10, { delivery_paused: true }, deviceToken);
		expect(res.status).toBe(200);
		expect(captured.updates).toEqual([{ delivery_paused: true }]);
	});
});
