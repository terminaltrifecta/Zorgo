import { describe, it, expect, vi, beforeEach } from "vitest";
import CustomerOrderStore from "./CustomerOrderStore";
import { registerTokenProvider } from "../utils/api";
import { API_BASE_URL } from "../constants";
import type { Order } from "../interfaces";

const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ order: { order_id: 1 } }) }) as never);

beforeEach(() => {
	fetchMock.mockClear();
	globalThis.fetch = fetchMock as never;
	registerTokenProvider(async () => "session-jwt");
	CustomerOrderStore.setState({ orders: {}, isLoading: false, error: null });
});

describe("fetchOrder", () => {
	it("requests the catering order-by-id endpoint with the token as a query param", async () => {
		await CustomerOrderStore.getState().fetchOrder(1, "tok");

		const [url] = fetchMock.mock.calls[0] as never as [string, RequestInit];
		expect(url).toBe(`${API_BASE_URL}/catering/order/1?token=tok`);
	});

	it("stores the returned order under its own id", async () => {
		fetchMock.mockResolvedValueOnce({
			ok: true,
			json: async () => ({ order: { order_id: 7, time_requested: "2026-01-01T00:00:00.000Z" } }),
		} as never);

		const result = await CustomerOrderStore.getState().fetchOrder(7, "tok");

		expect(result).toEqual({ order_id: 7, time_requested: "2026-01-01T00:00:00.000Z" });
		expect(CustomerOrderStore.getState().orders[7]).toEqual(result);
	});

	it("surfaces the server error and returns null instead of storing anything", async () => {
		fetchMock.mockResolvedValueOnce({
			ok: false,
			json: async () => ({ error: "Invalid or expired token" }),
		} as never);

		const result = await CustomerOrderStore.getState().fetchOrder(1, "bad");

		expect(result).toBeNull();
		expect(CustomerOrderStore.getState().error).toBe("Invalid or expired token");
		expect(CustomerOrderStore.getState().orders[1]).toBeUndefined();
	});
});

describe("applyOrder", () => {
	it("replaces the stale entry wholesale rather than merging fields", () => {
		CustomerOrderStore.setState({
			orders: { 1: { order_id: 1, time_requested: "old", total: 1000 } as unknown as Order },
		});

		CustomerOrderStore.getState().applyOrder({ order_id: 1, time_requested: "new" } as unknown as Order);

		expect(CustomerOrderStore.getState().orders[1]).toEqual({ order_id: 1, time_requested: "new" });
	});
});

describe("clear", () => {
	it("empties the store", () => {
		CustomerOrderStore.setState({ orders: { 1: { order_id: 1 } as unknown as Order }, error: "boom" });
		CustomerOrderStore.getState().clear();
		expect(CustomerOrderStore.getState().orders).toEqual({});
		expect(CustomerOrderStore.getState().error).toBeNull();
	});
});
