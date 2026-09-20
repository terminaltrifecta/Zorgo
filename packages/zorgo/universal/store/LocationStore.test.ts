import { describe, it, expect, vi, beforeEach } from "vitest";

const captured = vi.hoisted(() => ({
	updates: [] as unknown[],
	row: { location_id: 1, franchise_id: 1, name: "Original" } as Record<string, unknown>,
}));

vi.mock("../utils/supabase", () => ({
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
}));

// See OrderStore.test.ts: persist's lazy AsyncStorage require blows up under Node,
// and this store doesn't persist location data anyway.
vi.mock("zustand/middleware", async (importOriginal) => {
	const actual = await importOriginal<typeof import("zustand/middleware")>();
	return { ...actual, persist: (config: unknown) => config };
});

import useLocationStore from "./LocationStore";
import { registerTokenProvider } from "../utils/api";
import { API_BASE_URL } from "../constants";
import type { Location } from "../interfaces";

const location = { location_id: 1, franchise_id: 1, name: "Original" } as Location;

const fetchMock = vi.fn(
	async () => ({ ok: true, json: async () => ({ data: { location_id: 1, force_close: true } }) }) as never,
);

beforeEach(() => {
	captured.updates.length = 0;
	fetchMock.mockClear();
	globalThis.fetch = fetchMock as never;
	registerTokenProvider(async () => "device-token");
	useLocationStore.setState({ locations: [location], selectedLocation: location });
});

describe("updateLocation", () => {
	it("routes a force_close-only update through apiFetch and updates selectedLocation", async () => {
		await useLocationStore.getState().updateLocation({ force_close: true }, location);

		const [url, init] = fetchMock.mock.calls[0] as never as [string, RequestInit];
		expect(url).toBe(`${API_BASE_URL}/locations/1`);
		expect(init.method).toBe("PATCH");
		expect(JSON.parse(init.body as string)).toEqual({ force_close: true });
		expect(captured.updates).toEqual([]);
		expect(useLocationStore.getState().selectedLocation?.force_close).toBe(true);
		expect(useLocationStore.getState().locations[0]!.force_close).toBe(true);
	});

	it("routes a name update through Supabase with only the changed key, leaving apiFetch untouched", async () => {
		await useLocationStore.getState().updateLocation({ name: "New Name" }, location);

		expect(fetchMock).not.toHaveBeenCalled();
		expect(captured.updates).toEqual([{ name: "New Name" }]);
		expect(useLocationStore.getState().selectedLocation?.name).toBe("New Name");
	});

	it("throws and leaves selectedLocation untouched when the backend PATCH fails", async () => {
		fetchMock.mockResolvedValueOnce({
			ok: false,
			json: async () => ({ error: "Not authorized for this location" }),
		} as never);

		await expect(
			useLocationStore.getState().updateLocation({ force_close: true }, location),
		).rejects.toThrow("Not authorized for this location");
		expect(useLocationStore.getState().selectedLocation?.force_close).toBeUndefined();
	});
});
