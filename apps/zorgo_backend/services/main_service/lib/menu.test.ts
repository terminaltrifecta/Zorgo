import { beforeEach, describe, expect, it, vi } from "vitest";
import { Platforms } from "@zorgo/universal/interfaces";
import { fetchMenu } from "./menu";

const exclusions = { categoryIds: [254], baseItemIds: [509], itemIds: [] as number[] };

const { fakeSupabase, cacheKeys, getMenu, getMenuExclusions } = vi.hoisted(() => ({
	fakeSupabase: { tag: "supabase" },
	cacheKeys: [] as string[],
	getMenu: vi.fn(
		async (_client: unknown, _franchiseId: number, _exclusions?: unknown) => ({
			items: [],
			categories: [],
			components: [],
			rules: [],
		}),
	),
	getMenuExclusions: vi.fn(
		async (
			_client: unknown,
			_franchiseId: number,
			_locationId: number,
			_platform: Platforms,
		) => ({ categoryIds: [254], baseItemIds: [509], itemIds: [] as number[] }),
	),
}));

vi.mock("./clients", () => ({ supabase: fakeSupabase }));
vi.mock("./cache", () => ({
	cached: (key: string, _ttl: number, fn: () => Promise<unknown>) => {
		cacheKeys.push(key);
		return fn();
	},
}));
vi.mock("@zorgo/universal/utils/menuUtils", () => ({ getMenu, getMenuExclusions }));

describe("fetchMenu", () => {
	beforeEach(() => {
		cacheKeys.length = 0;
		getMenu.mockClear();
		getMenuExclusions.mockClear();
	});

	it("passes the platform's visibility exclusions into getMenu", async () => {
		await fetchMenu(16);

		expect(getMenuExclusions).toHaveBeenCalledWith(fakeSupabase, 16, 0, Platforms.Website);
		expect(getMenu).toHaveBeenCalledWith(fakeSupabase, 16, exclusions);
	});

	it("defaults to the website platform and honors an explicit one", async () => {
		await fetchMenu(16);
		await fetchMenu(16, Platforms.Kiosk);

		expect(getMenuExclusions.mock.calls.map((call) => call[3])).toEqual([
			Platforms.Website,
			Platforms.Kiosk,
		]);
	});

	it("keys the cache by platform so one platform cannot serve another", async () => {
		await fetchMenu(16);
		await fetchMenu(16, Platforms.Kiosk);

		expect(cacheKeys).toEqual(["menu:16:website", "menu:16:kiosk"]);
	});
});
