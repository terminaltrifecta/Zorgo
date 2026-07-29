import { describe, expect, it } from "vitest";
import {
	can,
	hasAccess,
	reducePermissions,
	requireAccess,
	resolveCapabilities,
	type PermissionRow,
} from "./capabilities";

const row = (r: Partial<PermissionRow>): PermissionRow => ({
	user_id: "u1",
	franchise_id: null,
	role: null,
	portal_role: null,
	location_ids: null,
	overrides: null,
	...r,
});

describe("resolveCapabilities", () => {
	it("owner wildcard covers every capability", () => {
		expect(resolveCapabilities("owner").has("menu.edit")).toBe(true);
		expect(resolveCapabilities("owner").has("staff.manage")).toBe(true);
	});

	it("portal roles resolve, they are not silently empty", () => {
		expect(resolveCapabilities("admin").has("portal.page.settings")).toBe(true);
		expect(resolveCapabilities("rep").has("portal.page.sales")).toBe(true);
		expect(resolveCapabilities("rep").has("portal.page.settings")).toBe(false);
	});

	it("manager gets role defaults but not menu.edit", () => {
		expect(resolveCapabilities("manager").has("orders.refund")).toBe(true);
		expect(resolveCapabilities("manager").has("menu.edit")).toBe(false);
	});

	it("grant adds, revoke removes and wins over grant", () => {
		expect(resolveCapabilities("manager", { grant: ["menu.edit"] }).has("menu.edit")).toBe(true);
		expect(resolveCapabilities("manager", { revoke: ["orders.refund"] }).has("orders.refund")).toBe(false);
		expect(
			resolveCapabilities("manager", { grant: ["menu.edit"], revoke: ["menu.edit"] }).has("menu.edit"),
		).toBe(false);
	});

	it("revoke bites a wildcard role", () => {
		const caps = resolveCapabilities("owner", { revoke: ["menu.edit"] });
		expect(caps.has("menu.edit")).toBe(false);
		expect(caps.has("orders.refund")).toBe(true);
	});

	it("no role, or an unrecognised role, has no capabilities", () => {
		expect(resolveCapabilities(undefined).size).toBe(0);
		expect(resolveCapabilities(null).size).toBe(0);
		expect(resolveCapabilities("device" as never).size).toBe(0);
	});
});

describe("can", () => {
	it("unions the franchise and portal scopes", () => {
		const ctx = { ztechRole: "staff" as const, portalRole: "rep" as const, overrides: undefined };
		expect(can(ctx, "orders.view")).toBe(true); // from staff
		expect(can(ctx, "portal.page.sales")).toBe(true); // from rep
		expect(can(ctx, "menu.edit")).toBe(false);
	});

	it("logged in but no roles ⇒ nothing is allowed", () => {
		expect(can(undefined, "orders.view")).toBe(false);
		expect(can({ ztechRole: null, portalRole: null, overrides: null }, "orders.view")).toBe(false);
	});

	it("overrides apply to the franchise scope only", () => {
		const ctx = { ztechRole: undefined, portalRole: "rep" as const, overrides: { grant: ["menu.edit" as const] } };
		expect(can(ctx, "menu.edit")).toBe(false);
	});
});

describe("hasAccess", () => {
	const auth = { franchiseIds: [1], locationIds: [10], portalRole: null };

	it("matches on either scope", () => {
		expect(hasAccess(auth, { franchiseId: 1 })).toBe(true);
		expect(hasAccess(auth, { locationId: 10 })).toBe(true);
		expect(hasAccess(auth, { franchiseId: 2 })).toBe(false);
		expect(hasAccess(auth, { locationId: 11 })).toBe(false);
	});

	it("ORs the scopes — a location miss still passes on the franchise", () => {
		expect(hasAccess(auth, { franchiseId: 1, locationId: 11 })).toBe(true);
		expect(hasAccess(auth, { franchiseId: 2, locationId: 10 })).toBe(true);
		expect(hasAccess(auth, { franchiseId: 2, locationId: 11 })).toBe(false);
	});

	// Every caller here is a tenant check on a resource; an unresolvable
	// resource must read as "no" rather than skipping the check.
	it("fails closed on an empty scope, null ids, or no auth", () => {
		expect(hasAccess(auth, {})).toBe(false);
		expect(hasAccess(auth, { franchiseId: null, locationId: null })).toBe(false);
		expect(hasAccess(undefined, { franchiseId: 1 })).toBe(false);
		expect(hasAccess({}, { franchiseId: 1 })).toBe(false);
	});

	it("admits portal roles only where the caller opts in", () => {
		const rep = { franchiseIds: [], locationIds: [], portalRole: "rep" as const };
		expect(hasAccess(rep, { franchiseId: 2 })).toBe(false);
		expect(hasAccess(rep, { franchiseId: 2, portal: true })).toBe(true);
		expect(hasAccess(auth, { franchiseId: 2, portal: true })).toBe(false);
	});
});

describe("requireAccess", () => {
	const run = (auth: unknown) => {
		let forbidden = false;
		let passed = false;
		const c = {
			get: () => auth,
			json: (_b: unknown, _s: 403) => {
				forbidden = true;
				return {} as Response;
			},
		} as never;
		return requireAccess({ capability: "orders.refund" })(c, async () => {
			passed = true;
		}).then(() => ({ forbidden, passed }));
	};

	it("403s a role that lacks the capability", async () => {
		expect(await run({ ztechRole: "staff" })).toEqual({ forbidden: true, passed: false });
	});

	it("passes a role that has it", async () => {
		expect(await run({ ztechRole: "manager" })).toEqual({ forbidden: false, passed: true });
	});

	it("lets device tokens through — they predate capabilities", async () => {
		expect(await run({ type: "device" })).toEqual({ forbidden: false, passed: true });
	});

	it("403s an absent auth context", async () => {
		expect(await run(undefined)).toEqual({ forbidden: true, passed: false });
	});

	const runTenant = (
		auth: unknown,
		franchiseOf: () => number | null,
		portal?: boolean,
	) => {
		let forbidden = false;
		let passed = false;
		const c = {
			get: () => auth,
			json: (_b: unknown, _s: 403) => {
				forbidden = true;
				return {} as Response;
			},
		} as never;
		return requireAccess({ franchiseOf, portal })(c, async () => {
			passed = true;
		}).then(() => ({ forbidden, passed }));
	};

	it("passes a caller who belongs to the resource's franchise", async () => {
		expect(await runTenant({ franchiseIds: [1, 2] }, () => 2)).toEqual({
			forbidden: false,
			passed: true,
		});
	});

	it("403s a caller who does not", async () => {
		expect(await runTenant({ franchiseIds: [1] }, () => 2)).toEqual({
			forbidden: true,
			passed: false,
		});
	});

	it("403s when the franchise cannot be resolved — fails closed", async () => {
		expect(await runTenant({ franchiseIds: [1] }, () => null)).toEqual({
			forbidden: true,
			passed: false,
		});
	});

	it("holds device tokens to the tenant check even though they skip capabilities", async () => {
		expect(await runTenant({ type: "device", franchiseIds: [1] }, () => 2)).toEqual({
			forbidden: true,
			passed: false,
		});
	});

	it("403s a portal role unless the route opts in", async () => {
		expect(await runTenant({ franchiseIds: [], portalRole: "admin" }, () => 2)).toEqual({
			forbidden: true,
			passed: false,
		});
		expect(await runTenant({ franchiseIds: [], portalRole: "admin" }, () => 2, true)).toEqual({
			forbidden: false,
			passed: true,
		});
	});
});

describe("reducePermissions", () => {
	it("splits franchise and portal rows into their scopes", () => {
		const access = reducePermissions([
			row({ franchise_id: 1, role: "manager", location_ids: [10, 11], overrides: { grant: ["menu.edit"] } }),
			row({ portal_role: "rep" }),
		]);
		expect(access.ztechRole).toBe("manager");
		expect(access.portalRole).toBe("rep");
		expect(access.overrides).toEqual({ grant: ["menu.edit"] });
		expect(access.franchiseIds).toEqual([1]);
		expect(access.locationIds).toEqual([10, 11]);
		expect(access.fullAccessFranchiseIds).toEqual([]);
		expect(access.franchises).toEqual({
			1: { role: "manager", locationIds: [10, 11], overrides: { grant: ["menu.edit"] } },
		});
	});

	it("null location_ids marks the franchise for full-access expansion", () => {
		const access = reducePermissions([row({ franchise_id: 2, role: "owner" })]);
		expect(access.locationIds).toEqual([]);
		expect(access.fullAccessFranchiseIds).toEqual([2]);
		expect(access.franchises).toEqual({ 2: { role: "owner" } });
	});

	// The bug step 4 exists to fix, pinned as a disagreement rather than a fix:
	// the map holds both roles, the flat field holds whichever row came last.
	// Step 6 flips can() onto the map; until then this is the shadow to log.
	it("keeps a role per franchise while the flat role collapses them", () => {
		const access = reducePermissions([
			row({ franchise_id: 1, role: "owner" }),
			row({ franchise_id: 2, role: "staff" }),
		]);
		expect(access.franchises).toEqual({ 1: { role: "owner" }, 2: { role: "staff" } });
		expect(access.ztechRole).toBe("staff");
		expect(access.franchiseIds).toEqual([1, 2]);
		expect(can(access, "menu.edit")).toBe(false); // staff's answer, applied to franchise 1 too
	});

	it("ignores rows carrying neither a franchise role nor a portal role", () => {
		const access = reducePermissions([row({ franchise_id: 3 }), row({ role: "owner" })]);
		expect(access.franchises).toEqual({});
		expect(access.franchiseIds).toEqual([]);
	});

	it("no rows ⇒ no roles, no ids, can() denies", () => {
		const access = reducePermissions([]);
		expect(access.ztechRole).toBeUndefined();
		expect(access.portalRole).toBeUndefined();
		expect(access.franchiseIds).toEqual([]);
		expect(can(access, "orders.view")).toBe(false);
	});
});
