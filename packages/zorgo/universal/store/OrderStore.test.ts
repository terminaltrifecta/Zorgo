import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../utils/supabase", () => ({ supabase: { channel: vi.fn(), removeChannel: vi.fn() } }));

// The store's `persist` middleware lazily `require()`s @react-native-async-storage under
// Node (no `window`), deep inside zustand's own bundled code — that require is outside
// Vite/Vitest's transform graph, so neither the global setup mock nor a local `vi.mock` of
// that package can reach it (confirmed: both leave the real module's `getValue` throwing
// "window is not defined" as an unhandled rejection that fails the run despite every
// assertion passing). Neutralizing `persist` itself sidesteps the storage code path
// entirely — this store doesn't actually persist any order data anyway (`partialize: () =>
// ({})`), so nothing about `rescheduleOrder`'s behavior depends on persistence.
vi.mock("zustand/middleware", async (importOriginal) => {
	const actual = await importOriginal<typeof import("zustand/middleware")>();
	return { ...actual, persist: (config: unknown) => config };
});

import useOrderStore from "./OrderStore";
import { registerTokenProvider } from "../utils/api";
import { API_BASE_URL } from "../constants";
import type { Order } from "../interfaces";

const fetchMock = vi.fn(
	async () => ({ ok: true, json: async () => ({ order: { order_id: 1, time_requested: "new" } }) }) as never,
);

beforeEach(() => {
	fetchMock.mockClear();
	globalThis.fetch = fetchMock as never;
	registerTokenProvider(async () => "session-jwt");
	useOrderStore.setState({ orders: [{ order_id: 1, time_requested: "old" } as unknown as Order] });
});

describe("rescheduleOrder", () => {
	it("POSTs the new time to the reschedule endpoint", async () => {
		const time = new Date("2026-03-01T12:15:00.000Z");
		await useOrderStore.getState().rescheduleOrder(1, time);

		const [url, init] = fetchMock.mock.calls[0] as never as [string, RequestInit];
		expect(url).toBe(`${API_BASE_URL}/orders/1/reschedule`);
		expect(JSON.parse(init.body as string)).toEqual({ time_requested: time.toISOString() });
	});

	it("replaces the order in the store with what the endpoint returned", async () => {
		await useOrderStore.getState().rescheduleOrder(1, new Date());
		expect(useOrderStore.getState().orders[0]).toEqual({ order_id: 1, time_requested: "new" });
	});

	it("throws the server error and leaves the store untouched", async () => {
		fetchMock.mockResolvedValueOnce({
			ok: false,
			json: async () => ({ error: "Order is already cancelled" }),
		} as never);

		await expect(useOrderStore.getState().rescheduleOrder(1, new Date())).rejects.toThrow(
			"Order is already cancelled",
		);
		expect(useOrderStore.getState().orders[0]).toEqual({ order_id: 1, time_requested: "old" });
	});
});
