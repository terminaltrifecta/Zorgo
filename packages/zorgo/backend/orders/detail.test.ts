import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Order } from "../../universal/interfaces";

const mockSupabaseFrom = vi.fn();
const mockSupabaseRpc = vi.fn();
vi.mock("../supabase", () => ({
	createBackendSupabase: () => ({
		from: (...args: unknown[]) => mockSupabaseFrom(...args),
		rpc: (...args: unknown[]) => mockSupabaseRpc(...args),
	}),
}));

const { attachOrderDetail } = await import("./detail");

const ORDER = { order_id: 7, location_id: 10 } as Order;

function eventsRows(rows: Record<string, unknown>[]) {
	mockSupabaseFrom.mockReturnValue({
		select: () => ({ eq: () => ({ order: async () => ({ data: rows }) }) }),
	});
}

beforeEach(() => {
	mockSupabaseFrom.mockReset();
	mockSupabaseRpc.mockReset();
});

describe("attachOrderDetail", () => {
	it("says 'no approval recorded' honestly — an empty event list carries no actorNames", async () => {
		eventsRows([]);

		const result = await attachOrderDetail(ORDER, 1);

		expect(result.events).toEqual([]);
		expect(result.actorNames).toBeUndefined();
		expect(mockSupabaseRpc).not.toHaveBeenCalled();
	});

	it("skips the grants lookup entirely when no event carries a userId", async () => {
		eventsRows([{ id: 1, event_name: "order.placed", payload: {} }]);

		const result = await attachOrderDetail(ORDER, 1);

		expect(result.actorNames).toBeUndefined();
		expect(mockSupabaseRpc).not.toHaveBeenCalled();
	});

	it("joins a confirming userId to a display name via list_grants, scoped to the order's franchise", async () => {
		eventsRows([
			{ id: 1, event_name: "order.catering.requested", payload: {} },
			{ id: 2, event_name: "order.catering.confirmed", payload: { via: "dashboard", userId: "u1" } },
		]);
		mockSupabaseRpc.mockResolvedValueOnce({
			data: [{ user_id: "u1", email: "manager@gozestia.com", name: "Paul Manager" }],
		});

		const result = await attachOrderDetail(ORDER, 1);

		expect(mockSupabaseRpc).toHaveBeenCalledWith("list_grants", { p_franchise_id: 1 });
		expect(result.actorNames).toEqual({ u1: "Paul Manager" });
	});

	it("falls back to email when the grant has no full_name set", async () => {
		eventsRows([{ id: 1, event_name: "order.catering.confirmed", payload: { userId: "u1" } }]);
		mockSupabaseRpc.mockResolvedValueOnce({
			data: [{ user_id: "u1", email: "info@gozestia.com", name: null }],
		});

		const result = await attachOrderDetail(ORDER, 1);

		expect(result.actorNames).toEqual({ u1: "info@gozestia.com" });
	});

	it("skips the lookup when the order's franchise can't be resolved, even with a userId present", async () => {
		eventsRows([{ id: 1, event_name: "order.catering.confirmed", payload: { userId: "u1" } }]);

		const result = await attachOrderDetail(ORDER, null);

		expect(result.actorNames).toBeUndefined();
		expect(mockSupabaseRpc).not.toHaveBeenCalled();
	});

	it("a device confirm (deviceId, no userId) leaves actorNames unset", async () => {
		eventsRows([{ id: 1, event_name: "order.catering.confirmed", payload: { via: "pos", deviceId: 3 } }]);

		const result = await attachOrderDetail(ORDER, 1);

		expect(result.actorNames).toBeUndefined();
		expect(mockSupabaseRpc).not.toHaveBeenCalled();
	});
});
