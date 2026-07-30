import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
	can,
	canPage,
	CAPABILITIES,
	hasAccess,
	reducePermissions,
	requireAccess,
	resolveCapabilities,
	type ActionCapability,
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

// owner at 1, staff at 2 — one user who must be answered as two different
// people. Every test below is some version of that.
const mixed = {
	portalRole: undefined,
	franchises: { 1: { role: "owner" as const }, 2: { role: "staff" as const } },
};

describe("can", () => {
	it("answers from the named franchise's role, not from any other", () => {
		expect(can(mixed, "orders.refund", 1)).toBe(true); // owner at 1
		expect(can(mixed, "orders.refund", 2)).toBe(false); // staff at 2
		expect(can(mixed, "menu.edit", 1)).toBe(true);
		expect(can(mixed, "menu.edit", 2)).toBe(false);
	});

	// The hole this closed: the franchise used to be optional and omitting it fell
	// back to a flat role that collapsed every franchise, so a caller who simply
	// forgot the argument got the union of every privilege they held anywhere.
	it("denies when the franchise is unknown or unheld — a missing grant is not an unknown one", () => {
		expect(can(mixed, "orders.refund", null)).toBe(false);
		expect(can(mixed, "orders.refund", 3)).toBe(false);
	});

	it("logged in but no roles ⇒ nothing is allowed", () => {
		expect(can(undefined, "orders.view", 1)).toBe(false);
		expect(can({ portalRole: null, franchises: {} }, "orders.view", 1)).toBe(false);
	});

	it("honours per-franchise overrides, and portal roles union in on top", () => {
		const revoked = {
			portalRole: undefined,
			franchises: { 1: { role: "owner" as const, overrides: { revoke: ["orders.refund" as const] } } },
		};
		expect(can(revoked, "orders.refund", 1)).toBe(false);
		expect(can({ ...revoked, portalRole: "admin" as const }, "orders.refund", 1)).toBe(true);
	});

	// String keys are what survives JSON; a numeric lookup must find the same row.
	it("reads the same entry whether the map came from JSON or from memory", () => {
		const parsed = JSON.parse(JSON.stringify(mixed)) as typeof mixed;
		expect(can(parsed, "orders.refund", 1)).toBe(true);
		expect(can(parsed, "orders.refund", 2)).toBe(false);
	});
});

describe("canPage", () => {
	// The deliberate looseness: a page gate runs in middleware, before a franchise
	// is selected, so holding the page anywhere opens the screen. The per-franchise
	// question is asked inside the page — and on the endpoints it calls.
	it("unions over franchises — held at one is enough", () => {
		expect(canPage(mixed, "ztech.page.menu")).toBe(true); // owner at 1 only
		expect(canPage({ ...mixed, franchises: { 2: { role: "staff" } } }, "ztech.page.menu")).toBe(false);
	});

	it("admits portal roles, which hold no franchise at all", () => {
		expect(canPage({ portalRole: "rep", franchises: {} }, "portal.page.sales")).toBe(true);
		expect(canPage({ portalRole: "rep", franchises: {} }, "portal.page.settings")).toBe(false);
	});

	it("no roles ⇒ no pages", () => {
		expect(canPage(undefined, "ztech.page.orders")).toBe(false);
		expect(canPage({ franchises: {} }, "ztech.page.orders")).toBe(false);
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
		return requireAccess({ capability: "orders.modify", franchiseOf: () => 1 })(c, async () => {
			passed = true;
		}).then(() => ({ forbidden, passed }));
	};

	const at = (role: string) => ({ franchiseIds: [1], franchises: { 1: { role } } });

	it("403s a role that lacks the capability", async () => {
		expect(await run(at("staff"))).toEqual({ forbidden: true, passed: false });
	});

	it("passes a role that has it", async () => {
		expect(await run(at("manager"))).toEqual({ forbidden: false, passed: true });
	});

	it("lets device tokens through — they predate capabilities", async () => {
		expect(await run({ type: "device", franchiseIds: [1] })).toEqual({
			forbidden: false,
			passed: true,
		});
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

	// The whole model, end to end: one token, one route, two franchises, two
	// answers. Without this the per-franchise map is a thing nothing consults.
	it("judges the capability by the franchise franchiseOf resolved", async () => {
		const mixed = {
			type: "dashboard",
			franchiseIds: [1, 2],
			franchises: { 1: { role: "owner" }, 2: { role: "staff" } },
		};
		const run = (franchiseId: number) => {
			let forbidden = false;
			let passed = false;
			const c = {
				get: () => mixed,
				json: (_b: unknown, _s: 403) => {
					forbidden = true;
					return {} as Response;
				},
			} as never;
			return requireAccess({ capability: "orders.refund", franchiseOf: () => franchiseId })(
				c,
				async () => {
					passed = true;
				},
			).then(() => ({ forbidden, passed }));
		};

		expect(await run(1)).toEqual({ forbidden: false, passed: true });
		expect(await run(2)).toEqual({ forbidden: true, passed: false });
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
		expect(access.portalRole).toBe("rep");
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

	// Two rows used to collapse into one flat role, so whichever franchise lost the
	// collapse got the other's answer. Nothing collapses now, and the read has no
	// ORDER BY, so the result must not depend on the order rows arrive in either.
	it("keeps a role per franchise, whichever order the rows arrive in", () => {
		const rows = [row({ franchise_id: 1, role: "owner" }), row({ franchise_id: 2, role: "staff" })];
		const access = reducePermissions(rows);

		expect(access.franchises).toEqual({ 1: { role: "owner" }, 2: { role: "staff" } });
		expect(access.franchiseIds).toEqual([1, 2]);
		expect(can(access, "menu.edit", 1)).toBe(true);
		expect(can(access, "menu.edit", 2)).toBe(false); // never inherits franchise 1's owner
		expect(reducePermissions([...rows].reverse()).franchises).toEqual(access.franchises);
	});

	it("ignores rows carrying neither a franchise role nor a portal role", () => {
		const access = reducePermissions([row({ franchise_id: 3 }), row({ role: "owner" })]);
		expect(access.franchises).toEqual({});
		expect(access.franchiseIds).toEqual([]);
	});

	it("no rows ⇒ no roles, no ids, can() denies", () => {
		const access = reducePermissions([]);
		expect(access.portalRole).toBeUndefined();
		expect(access.franchiseIds).toEqual([]);
		expect(can(access, "orders.view", 1)).toBe(false);
	});
});

// A capability can sit in CAPABILITIES, in ROLE_CAPABILITIES and in the /dev probe
// matrix while guarding no route — `orders.refund` did, and the endpoint accepted
// anyone. The probe answers "does this role hold this", never "does anything ask".
//
// Every action id below guards nothing today. The list is deliberately explicit:
// adding a capability without a guard fails this suite until it is either wired
// up or admitted here, so "defined" never again gets mistaken for "enforced".
// See docs/authorization-audit.md §7.
const UNENFORCED: ActionCapability[] = [
	"orders.view",
	"orders.modify",
	"catering.view",
	"menu.edit",
	"promotions.edit",
	"staff.manage",
	"notifications.manage_self",
];

describe("action capabilities are actually enforced", () => {
	// ponytail: grep, not an AST walk. A hit is any mention outside the id lists,
	// the probe and the tests — an assignment or a string would pass. It catches
	// "nothing references this at all", which is the failure that happened.
	const root = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "../../..");
	const callSites = (capability: string): string[] => {
		try {
			return execFileSync(
				"grep",
				[
					"-rlF",
					capability,
					"--include=*.ts",
					"--include=*.tsx",
					"--exclude=*.test.ts",
					"--exclude=capabilities.ts",
					"--exclude=access-check.ts",
					"--exclude-dir=node_modules",
					"apps",
					"packages",
				],
				{ cwd: root, encoding: "utf8" },
			)
				.split("\n")
				.filter(Boolean);
		} catch {
			return []; // grep exits 1 when nothing matches
		}
	};

	it("orders.refund is enforced, which is the control for the grep itself", () => {
		expect(callSites("orders.refund")).toContain(
			"apps/zorgo_backend/services/main_service/src/routes/refund.ts",
		);
	});

	const actions = CAPABILITIES.filter(
		(c): c is ActionCapability => !c.includes(".page."),
	);

	for (const capability of actions.filter((c) => !UNENFORCED.includes(c))) {
		it(`${capability} has a non-probe call site`, () => {
			expect(callSites(capability)).not.toEqual([]);
		});
	}

	// The other direction: an id that gets guarded must leave this list, or the
	// list rots into a permanent excuse.
	for (const capability of UNENFORCED) {
		it(`${capability} is still unguarded, as UNENFORCED claims`, () => {
			expect(callSites(capability)).toEqual([]);
		});
	}
});
