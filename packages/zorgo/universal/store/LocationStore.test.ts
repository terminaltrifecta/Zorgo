import { describe, it, expect, vi, beforeEach } from "vitest";

const row = vi.hoisted(() => ({ current: null as unknown }));

vi.mock("../utils/supabase", () => {
	const query: any = {};
	for (const m of ["from", "select", "eq", "throwOnError"]) query[m] = vi.fn(() => query);
	query.single = vi.fn(async () => ({ data: row.current, error: null }));
	return { supabase: query };
});

// Same reason as OrderStore.test.ts: persist's lazy storage require throws under Node.
vi.mock("zustand/middleware", async (importOriginal) => {
	const actual = await importOriginal<typeof import("zustand/middleware")>();
	return { ...actual, persist: (config: unknown) => config };
});

import { useLocationStore } from "./LocationStore";
import { registerTokenProvider } from "../utils/api";
import { API_BASE_URL } from "../constants";
import type { Location } from "../interfaces";

const downtown = { location_id: 1, franchise_id: 9, name: "Downtown", force_close: false } as Location;
const uptown = { location_id: 2, franchise_id: 9, name: "Uptown", force_close: false } as Location;

const fetchMock = vi.fn();

function respond(status: number, body: unknown) {
	fetchMock.mockResolvedValueOnce({ ok: status < 400, status, json: async () => body });
}

beforeEach(() => {
	fetchMock.mockReset();
	globalThis.fetch = fetchMock as never;
	registerTokenProvider(async () => "device-jwt");
	useLocationStore.setState({ locations: [downtown, uptown], selectedLocation: downtown });
});

describe("setLocationStatus", () => {
	it("PATCHes only the switch that changed, to that location's status route", async () => {
		respond(200, { data: { ...downtown, force_close: true } });

		await useLocationStore.getState().setLocationStatus(1, { force_close: true });

		const [url, init] = fetchMock.mock.calls[0]!;
		expect(url).toBe(`${API_BASE_URL}/locations/1/status`);
		expect(init.method).toBe("PATCH");
		expect(JSON.parse(init.body)).toEqual({ force_close: true });
	});

	it("stores the row the server returned in both the list and the selection", async () => {
		const saved = { ...downtown, force_close: true, delivery_paused: true };
		respond(200, { data: saved });

		await useLocationStore.getState().setLocationStatus(1, { force_close: true });

		const state = useLocationStore.getState();
		expect(state.selectedLocation).toEqual(saved);
		expect(state.locations).toEqual([saved, uptown]);
	});

	it("leaves the selection alone when another location is updated", async () => {
		respond(200, { data: { ...uptown, delivery_paused: true } });

		await useLocationStore.getState().setLocationStatus(2, { delivery_paused: true });

		const state = useLocationStore.getState();
		expect(state.selectedLocation).toBe(downtown);
		expect(state.locations[1]?.delivery_paused).toBe(true);
	});

	it("throws the server's message and changes nothing when the write is refused", async () => {
		respond(403, { error: "Not authorized for this location" });

		await expect(
			useLocationStore.getState().setLocationStatus(1, { force_close: true }),
		).rejects.toThrow("Not authorized for this location");

		expect(useLocationStore.getState().selectedLocation?.force_close).toBe(false);
	});

	it("still throws something readable when the error body isn't JSON", async () => {
		fetchMock.mockResolvedValueOnce({
			ok: false,
			status: 502,
			json: async () => {
				throw new SyntaxError("Unexpected token <");
			},
		});

		await expect(
			useLocationStore.getState().setLocationStatus(1, { force_close: true }),
		).rejects.toThrow("Could not update location (502).");
	});
});

describe("refreshLocation", () => {
	it("picks up a switch flipped on another device", async () => {
		row.current = { ...downtown, force_close: true };

		await useLocationStore.getState().refreshLocation(1);

		expect(useLocationStore.getState().selectedLocation?.force_close).toBe(true);
		expect(useLocationStore.getState().locations[0]?.force_close).toBe(true);
	});
});
