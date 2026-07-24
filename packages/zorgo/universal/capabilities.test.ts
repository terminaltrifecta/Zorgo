import { describe, expect, it } from "vitest";
import {
	can,
	reducePermissions,
	requireCapability,
	resolveCapabilities,
	type PermissionRow,
} from "./capabilities";

const row = (
	scope: PermissionRow["scope"],
	scope_info: PermissionRow["scope_info"],
): PermissionRow => ({ id: 1, user_id: "u1", scope, scope_info });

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

describe("requireCapability", () => {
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
		return requireCapability("orders.refund")(c, async () => {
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
});

describe("reducePermissions", () => {
	it("splits franchise and portal rows into their scopes", () => {
		const access = reducePermissions([
			row("franchise", { role: "manager", franchise_ids: [1], location_ids: [10, 11], grant: ["menu.edit"] }),
			row("portal", { role: "rep" }),
		]);
		expect(access.ztechRole).toBe("manager");
		expect(access.portalRole).toBe("rep");
		expect(access.overrides).toEqual({ grant: ["menu.edit"], revoke: undefined });
		expect(access.franchiseIds).toEqual([1]);
		expect(access.locationIds).toEqual([10, 11]);
		expect(access.fullAccessFranchiseIds).toEqual([]);
	});

	it("missing location_ids marks the franchise for full-access expansion", () => {
		const access = reducePermissions([
			row("franchise", { role: "owner", franchise_ids: [2] }),
		]);
		expect(access.locationIds).toEqual([]);
		expect(access.fullAccessFranchiseIds).toEqual([2]);
	});

	it("no rows ⇒ no roles, no ids, can() denies", () => {
		const access = reducePermissions([]);
		expect(access.ztechRole).toBeUndefined();
		expect(access.portalRole).toBeUndefined();
		expect(access.franchiseIds).toEqual([]);
		expect(can(access, "orders.view")).toBe(false);
	});
});
