import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Redis } from "@upstash/redis";

const peekToken = vi.fn();
vi.mock("../tokenUtils", () => ({ peekToken }));

const mockSupabaseFrom = vi.fn();
vi.mock("../supabase", () => ({
	createBackendSupabase: () => ({ from: (...args: unknown[]) => mockSupabaseFrom(...args) }),
}));

const { resolveOrderAccess, ORDER_ACCESS_TOKEN_PURPOSE } = await import("./access");

const redis = {} as Redis;

beforeEach(() => {
	peekToken.mockReset();
	mockSupabaseFrom.mockReset();
});

function permissionRows(rows: Record<string, unknown>[]) {
	mockSupabaseFrom.mockReturnValue({
		select: () => ({ eq: async () => ({ data: rows }) }),
	});
}

describe("resolveOrderAccess", () => {
	it("returns null for an unknown or expired token", async () => {
		peekToken.mockResolvedValueOnce(null);
		expect(await resolveOrderAccess(redis, "bad-token")).toBeNull();
	});

	it("reads the order-access purpose, not some other token's namespace", async () => {
		peekToken.mockResolvedValueOnce(null);
		await resolveOrderAccess(redis, "tok");
		expect(peekToken).toHaveBeenCalledWith(redis, "tok", ORDER_ACCESS_TOKEN_PURPOSE);
	});

	it("resolves a staff token to that user's live access, tagged for the confirm-path via", async () => {
		peekToken.mockResolvedValueOnce({ orderId: 42, userId: "u1" });
		permissionRows([
			{ franchise_id: 1, role: "manager", portal_role: null, location_ids: null, overrides: null },
		]);

		const result = await resolveOrderAccess(redis, "tok");

		expect(result?.orderId).toBe(42);
		expect(result?.access).toMatchObject({
			type: "dashboard",
			userId: "u1",
			franchiseIds: [1],
			franchises: { 1: { role: "manager" } },
		});
	});

	it("a userId whose grant was since revoked resolves to no franchises — live, not cached", async () => {
		peekToken.mockResolvedValueOnce({ orderId: 42, userId: "u1" });
		permissionRows([]);

		const result = await resolveOrderAccess(redis, "tok");

		expect(result?.access).toMatchObject({ franchiseIds: [], franchises: {} });
	});

	it("a userId-less token (customer, or an address with no matching account) grants no capabilities", async () => {
		peekToken.mockResolvedValueOnce({ orderId: 42 });

		const result = await resolveOrderAccess(redis, "tok");

		expect(result).toEqual({
			orderId: 42,
			access: { franchises: {}, franchiseIds: [], locationIds: [] },
		});
		expect(mockSupabaseFrom).not.toHaveBeenCalled();
	});
});
