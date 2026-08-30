import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cached } from "./cache";

const { get, setex } = vi.hoisted(() => ({ get: vi.fn(), setex: vi.fn() }));

vi.mock("./clients", () => ({ redis: { get, setex } }));

describe("cached", () => {
	beforeEach(() => {
		get.mockReset();
		setex.mockReset();
		// The fail-open paths log; keep the suite output readable.
		vi.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("serves a hit without calling the loader", async () => {
		get.mockResolvedValue({ items: [] });
		const load = vi.fn();

		expect(await cached("menu:15:website", 60, load)).toEqual({ items: [] });
		expect(load).not.toHaveBeenCalled();
	});

	it("loads and writes through on a miss", async () => {
		get.mockResolvedValue(null);
		setex.mockResolvedValue("OK");

		expect(await cached("menu:15:website", 60, async () => "fresh")).toBe("fresh");
		expect(setex).toHaveBeenCalledWith("menu:15:website", 60, "fresh");
	});

	// The ECONNREFUSED case: /franchise-info/menu used to 500 and break every
	// site's prebuild whenever Redis was down.
	it("falls through to the loader when the read throws", async () => {
		get.mockRejectedValue(new Error("connect ECONNREFUSED 127.0.0.1:6379"));

		expect(await cached("menu:15:website", 60, async () => "fresh")).toBe("fresh");
		expect(setex).not.toHaveBeenCalled();
	});

	it("still returns the loaded value when the write throws", async () => {
		get.mockResolvedValue(null);
		setex.mockRejectedValue(new Error("connect ECONNREFUSED 127.0.0.1:6379"));

		expect(await cached("menu:15:website", 60, async () => "fresh")).toBe("fresh");
	});
});
