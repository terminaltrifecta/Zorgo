import { describe, it, expect } from "vitest";
import { matchesLocation, roleOf } from "./UserList";
import type { UserGrant } from "../capabilities";

const user = (over: Partial<UserGrant> = {}) =>
	({ user_id: "u1", ...over }) as UserGrant;

describe("matchesLocation", () => {
	// The reach rule: an unscoped grant is not "no locations", it is every location.
	// Filtering it out would hide exactly the people with the widest access.
	it("keeps a grant with no location_ids under any location filter", () => {
		expect(matchesLocation(user({ location_ids: null }), "7")).toBe(true);
		expect(matchesLocation(user({ location_ids: [] }), "7")).toBe(true);
		expect(matchesLocation(user(), "7")).toBe(true);
	});

	it("keeps a scoped grant only for a location it names", () => {
		const scoped = user({ location_ids: [3, 7] });
		expect(matchesLocation(scoped, "7")).toBe(true);
		expect(matchesLocation(scoped, "9")).toBe(false);
	});

	it("compares numerically — the filter value arrives as a string", () => {
		expect(matchesLocation(user({ location_ids: [7] }), "7")).toBe(true);
	});
});

describe("roleOf", () => {
	it("prefers the portal role over the franchise role", () => {
		expect(roleOf(user({ role: "owner", portal_role: "dev" } as Partial<UserGrant>))).toBe("dev");
	});

	it("falls back to the franchise role", () => {
		expect(roleOf(user({ role: "owner" } as Partial<UserGrant>))).toBe("owner");
	});

	// Grouping must not silently drop a row that holds neither.
	it("names a bucket for a grant with no role at all", () => {
		expect(roleOf(user())).toBe("no role");
	});
});
