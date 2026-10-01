import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../utils/api", () => ({ apiFetch: vi.fn() }));

import { fetchPlaceDetails, fetchPlaceSuggestions } from "./googlePlaces";
import { apiFetch } from "../../utils/api";

function respond(ok: boolean, body: unknown) {
	vi.mocked(apiFetch).mockResolvedValueOnce({ ok, json: async () => body } as never);
}

beforeEach(() => vi.mocked(apiFetch).mockReset());

describe("fetchPlaceSuggestions", () => {
	it("sends the session token and bias the proxy expects", async () => {
		respond(true, { data: [{ placeId: "p1", description: "1 Main St" }] });
		const bias = { lat: 42.28, lng: -83.74, radiusMiles: 5 };

		const results = await fetchPlaceSuggestions("1 Main", "session-1", bias);

		expect(results).toEqual([{ placeId: "p1", description: "1 Main St" }]);
		const [path, init] = vi.mocked(apiFetch).mock.calls[0]!;
		expect(path).toBe("/places/autocomplete");
		expect(JSON.parse(init!.body as string)).toEqual({
			input: "1 Main",
			sessionToken: "session-1",
			bias,
		});
	});

	it("sends a null bias rather than omitting it", async () => {
		respond(true, { data: [] });
		await fetchPlaceSuggestions("1 Main", "session-1");
		const [, init] = vi.mocked(apiFetch).mock.calls[0]!;
		expect(JSON.parse(init!.body as string).bias).toBeNull();
	});

	it("degrades to no suggestions when the proxy errors or the network fails", async () => {
		respond(false, { error: "Places autocomplete failed" });
		expect(await fetchPlaceSuggestions("1 Main", "s")).toEqual([]);

		vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError("Network request failed"));
		expect(await fetchPlaceSuggestions("1 Main", "s")).toEqual([]);
	});
});

describe("fetchPlaceDetails", () => {
	it("returns the resolved address and coordinates", async () => {
		respond(true, { data: { address: "1 Main St, Ann Arbor, MI", lat: 42.28, lng: -83.74 } });

		const place = await fetchPlaceDetails("p1", "session-1");

		expect(place).toEqual({ address: "1 Main St, Ann Arbor, MI", lat: 42.28, lng: -83.74 });
		const [path, init] = vi.mocked(apiFetch).mock.calls[0]!;
		expect(path).toBe("/places/details");
		expect(JSON.parse(init!.body as string)).toEqual({ placeId: "p1", sessionToken: "session-1" });
	});

	it("returns null so the typed address can still be used when details fail", async () => {
		respond(false, { error: "Place has no resolvable address" });
		expect(await fetchPlaceDetails("p1", "s")).toBeNull();

		vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError("Network request failed"));
		expect(await fetchPlaceDetails("p1", "s")).toBeNull();
	});
});
