import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
	authorize,
	canGrantOverrides,
	CAPABILITIES,
	FRANCHISE_ROLES,
	PORTAL_ROLES,
	reducePermissions,
	resolveCapabilities,
	type Access,
	type ActionCapability,
	type PermissionRow,
} from "./capabilities";

const row = (r: Partial<PermissionRow>): PermissionRow => ({
	franchise_id: null,
	role: null,
	portal_role: null,
	location_ids: null,
	overrides: null,
	...r,
});

describe("resolveCapabilities", () => {
	it("owner covers every action, but only the franchise-side pages", () => {
		expect(resolveCapabilities("owner").has("menu.edit")).toBe(true);
		expect(resolveCapabilities("owner").has("staff.manage")).toBe(true);
		expect(resolveCapabilities("owner").has("ztech.page.menu")).toBe(false);
		expect(resolveCapabilities("owner").has("portal.page.sales")).toBe(false);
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

	// `manager` is written as `[...STAFF_CAPABILITIES, …]` so the two lists cannot
	// drift. This pins what each role actually resolves to, so writing one role in
	// terms of another can never quietly change what anyone holds.
	it("every role resolves to exactly the set it is meant to", () => {
		const held = (role: (typeof FRANCHISE_ROLES | typeof PORTAL_ROLES)[number]) =>
			[...resolveCapabilities(role)].sort();

		expect(held("staff")).toEqual(
			[
				"ztech.page.franchises",
				"ztech.page.locations",
				"ztech.page.performance",
				"ztech.page.orders",
				"orders.view",
				"catering.view",
				"notifications.manage_self",
			].sort(),
		);

		expect(held("manager")).toEqual(
			[
				...held("staff"),
				"orders.refund",
				"orders.modify",
				"catering.confirm",
				"staff.manage",
				"ztech.page.users",
				"notifications.receive",
			].sort(),
		);

		expect(held("rep")).toEqual(
			[
				"portal.page.sales",
				"portal.page.analytics",
				"portal.page.analytics.overview",
				"portal.page.analytics.devices",
				"portal.page.analytics.website",
				"orders.view",
				"notifications.manage_self",
			].sort(),
		);

		// Owner is every action plus the same four pages the roles under it hold, and the
		// users page that comes with staff.manage — the rest of ztech, and all of the
		// portal, is Zorgo-side.
		expect(held("owner")).toEqual(
			[
				...held("staff").filter((c) => !c.includes(".page.")),
				"ztech.page.franchises",
				"ztech.page.locations",
				"ztech.page.performance",
				"ztech.page.orders",
				"ztech.page.users",
				"orders.refund",
				"orders.modify",
				"catering.confirm",
				"menu.edit",
				"promotions.edit",
				"staff.manage",
				"notifications.receive",
			].sort(),
		);

		expect(held("admin")).toEqual([...CAPABILITIES].sort());
	});
});

// owner at 1, staff at 2 — one user who must be answered as two different
// people. Every test below is some version of that.
const mixed: Access = {
	franchises: { 1: { role: "owner" }, 2: { role: "staff" } },
	franchiseIds: [1, 2],
	locationIds: [],
};

describe("authorize — actions", () => {
	it("answers from the named franchise's role, not from any other", () => {
		expect(authorize(mixed, { capability: "orders.refund", franchiseId: 1 })).toBe(true); // owner at 1
		expect(authorize(mixed, { capability: "orders.refund", franchiseId: 2 })).toBe(false); // staff at 2
		expect(authorize(mixed, { capability: "menu.edit", franchiseId: 1 })).toBe(true);
		expect(authorize(mixed, { capability: "menu.edit", franchiseId: 2 })).toBe(false);
	});

	// The hole this closed: the franchise used to be optional and omitting it fell
	// back to a flat role that collapsed every franchise, so a caller who simply
	// forgot the argument got the union of every privilege they held anywhere. The
	// overloads make omitting it a compile error now; null still has to deny.
	it("denies when the franchise is unknown or unheld — a missing grant is not an unknown one", () => {
		expect(authorize(mixed, { capability: "orders.refund", franchiseId: null })).toBe(false);
		expect(authorize(mixed, { capability: "orders.refund", franchiseId: 3 })).toBe(false);
	});

	it("logged in but no roles ⇒ nothing is allowed", () => {
		expect(authorize(undefined, { capability: "orders.view", franchiseId: 1 })).toBe(false);
		expect(
			authorize(
				{ portalRole: null, franchises: {}, franchiseIds: [], locationIds: [] },
				{ capability: "orders.view", franchiseId: 1 },
			),
		).toBe(false);
	});

	it("honours per-franchise overrides, and portal roles union in on top", () => {
		const revoked: Access = {
			franchises: { 1: { role: "owner", overrides: { revoke: ["orders.refund"] } } },
			franchiseIds: [1],
			locationIds: [],
		};
		expect(authorize(revoked, { capability: "orders.refund", franchiseId: 1 })).toBe(false);
		expect(
			authorize({ ...revoked, portalRole: "admin" }, { capability: "orders.refund", franchiseId: 1 }),
		).toBe(true);
	});

	// String keys are what survives JSON; a numeric lookup must find the same row.
	it("reads the same entry whether the map came from JSON or from memory", () => {
		const parsed = JSON.parse(JSON.stringify(mixed)) as Access;
		expect(authorize(parsed, { capability: "orders.refund", franchiseId: 1 })).toBe(true);
		expect(authorize(parsed, { capability: "orders.refund", franchiseId: 2 })).toBe(false);
	});
});

describe("canGrantOverrides", () => {
	// The escalation this closes: canGrant ranks roles, but an override names capabilities
	// directly, so a manager editing anyone could have written themselves a capability no
	// role they are allowed to assign carries.
	const manager: Access = {
		franchises: { 1: { role: "manager" } },
		franchiseIds: [1],
		locationIds: [],
	};

	it("refuses to hand out what the caller does not hold", () => {
		expect(resolveCapabilities("manager").has("menu.edit")).toBe(false); // the premise
		expect(canGrantOverrides(manager, 1, { grant: ["menu.edit"] })).toBe(false);
		expect(canGrantOverrides(manager, 1, { grant: ["orders.refund"] })).toBe(true);
	});

	it("checks every entry, not just the first", () => {
		expect(canGrantOverrides(manager, 1, { grant: ["orders.refund", "menu.edit"] })).toBe(false);
	});

	// Handing out a capability at a franchise you hold it in says nothing about another.
	it("is asked per franchise", () => {
		expect(canGrantOverrides(mixed, 1, { grant: ["menu.edit"] })).toBe(true); // owner at 1
		expect(canGrantOverrides(mixed, 2, { grant: ["menu.edit"] })).toBe(false); // staff at 2
	});

	it("lets a revoke through — taking away is not escalation", () => {
		expect(canGrantOverrides(manager, 1, { revoke: ["menu.edit"] })).toBe(true);
		expect(canGrantOverrides(manager, 1, {})).toBe(true);
		expect(canGrantOverrides(manager, 1, null)).toBe(true);
	});

	it("denies a caller with no access at all", () => {
		expect(canGrantOverrides(undefined, 1, { grant: ["orders.view"] })).toBe(false);
	});
});

describe("authorize — pages", () => {
	// The deliberate looseness: a page gate runs in middleware, before a franchise
	// is selected, so holding the page anywhere opens the screen. The per-franchise
	// question is asked inside the page — and on the endpoints it calls.
	it("unions over franchises — held at one is enough", () => {
		const revokedAtOne = { role: "owner", overrides: { revoke: ["ztech.page.orders"] } } as const;
		expect(
			authorize(
				{ ...mixed, franchises: { 1: revokedAtOne, 2: { role: "staff" } } },
				{ capability: "ztech.page.orders" },
			),
		).toBe(true); // staff at 2 still holds it
		expect(
			authorize({ ...mixed, franchises: { 1: revokedAtOne } }, { capability: "ztech.page.orders" }),
		).toBe(false);
	});

	// A page asks no tenant question, so a portal role with no franchise anywhere
	// still reaches its own pages.
	it("admits portal roles, which hold no franchise at all", () => {
		const rep: Access = { portalRole: "rep", franchises: {}, franchiseIds: [], locationIds: [] };
		expect(authorize(rep, { capability: "portal.page.sales" })).toBe(true);
		expect(authorize(rep, { capability: "portal.page.settings" })).toBe(false);
	});

	it("no roles ⇒ no pages", () => {
		expect(authorize(undefined, { capability: "ztech.page.orders" })).toBe(false);
		expect(
			authorize({ franchises: {}, franchiseIds: [], locationIds: [] }, { capability: "ztech.page.orders" }),
		).toBe(false);
	});
});

describe("authorize — tenant", () => {
	const auth: Access = { franchiseIds: [1], locationIds: [10], portalRole: null };

	it("matches on either scope", () => {
		expect(authorize(auth, { franchiseId: 1 })).toBe(true);
		expect(authorize(auth, { locationId: 10 })).toBe(true);
		expect(authorize(auth, { franchiseId: 2 })).toBe(false);
		expect(authorize(auth, { locationId: 11 })).toBe(false);
	});

	it("ORs the scopes — a location miss still passes on the franchise", () => {
		expect(authorize(auth, { franchiseId: 1, locationId: 11 })).toBe(true);
		expect(authorize(auth, { franchiseId: 2, locationId: 10 })).toBe(true);
		expect(authorize(auth, { franchiseId: 2, locationId: 11 })).toBe(false);
	});

	// Every caller here is a tenant check on a resource; an unresolvable
	// resource must read as "no" rather than skipping the check.
	it("fails closed on an empty scope, null ids, or no auth", () => {
		expect(authorize(auth, {})).toBe(false);
		expect(authorize(auth, { franchiseId: null, locationId: null })).toBe(false);
		expect(authorize(undefined, { franchiseId: 1 })).toBe(false);
		expect(authorize({} as Access, { franchiseId: 1 })).toBe(false);
	});

	// The tenant half runs before the capability half, so a caller who reaches
	// nothing is refused before their role is ever consulted.
	it("refuses a capability at a franchise the caller does not reach", () => {
		const stranger: Access = {
			franchises: { 1: { role: "owner" } },
			franchiseIds: [],
			locationIds: [],
		};
		expect(authorize(stranger, { capability: "orders.refund", franchiseId: 1 })).toBe(false);
	});

	it("admits rep only where the caller opts in", () => {
		const rep: Access = { franchiseIds: [], locationIds: [], portalRole: "rep" };
		expect(authorize(rep, { franchiseId: 2 })).toBe(false);
		expect(authorize(rep, { franchiseId: 2, portal: true })).toBe(true);
		expect(authorize(auth, { franchiseId: 2, portal: true })).toBe(false);
	});

	// Admin is the Zorgo developer role: wildcard capabilities, zero franchise
	// rows. Gating it on the per-call opt-in would deny it everywhere the opt-in
	// was not remembered, which is most places.
	it("admits admin everywhere, without the opt-in", () => {
		const admin: Access = { franchiseIds: [], locationIds: [], portalRole: "admin" };
		expect(authorize(admin, { franchiseId: 999 })).toBe(true);
		expect(authorize(admin, { locationId: 999 })).toBe(true);
		expect(authorize(admin, {})).toBe(true);
	});

	// Device tokens carry no role, so the capability half would refuse every POS
	// and kiosk in the field. They skip it — but not the tenant half.
	it("exempts device tokens from the capability half, not from the tenant half", () => {
		const device: Access = { type: "device", franchiseIds: [1], locationIds: [10] };
		expect(authorize(device, { capability: "orders.refund", franchiseId: 1 })).toBe(true);
		expect(authorize(device, { capability: "orders.refund", franchiseId: 2 })).toBe(false);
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
		expect(access.franchises).toEqual({
			1: { role: "manager", locationIds: [10, 11], overrides: { grant: ["menu.edit"] } },
		});
	});

	// An entry without locationIds is what full-franchise access looks like — the
	// gateway reads exactly that to expand a token's location ids at mint time.
	it("null location_ids leaves the franchise entry unscoped", () => {
		const access = reducePermissions([row({ franchise_id: 2, role: "owner" })]);
		expect(access.locationIds).toEqual([]);
		expect(access.franchises).toEqual({ 2: { role: "owner" } });
		expect(access.franchises![2].locationIds).toBeUndefined();
	});

	// Two rows used to collapse into one flat role, so whichever franchise lost the
	// collapse got the other's answer. Nothing collapses now, and the read has no
	// ORDER BY, so the result must not depend on the order rows arrive in either.
	it("keeps a role per franchise, whichever order the rows arrive in", () => {
		const rows = [row({ franchise_id: 1, role: "owner" }), row({ franchise_id: 2, role: "staff" })];
		const access = reducePermissions(rows);

		expect(access.franchises).toEqual({ 1: { role: "owner" }, 2: { role: "staff" } });
		expect(access.franchiseIds).toEqual([1, 2]);
		expect(authorize(access, { capability: "menu.edit", franchiseId: 1 })).toBe(true);
		// never inherits franchise 1's owner
		expect(authorize(access, { capability: "menu.edit", franchiseId: 2 })).toBe(false);
		expect(reducePermissions([...rows].reverse()).franchises).toEqual(access.franchises);
	});

	it("ignores rows carrying neither a franchise role nor a portal role", () => {
		const access = reducePermissions([row({ franchise_id: 3 }), row({ role: "owner" })]);
		expect(access.franchises).toEqual({});
		expect(access.franchiseIds).toEqual([]);
	});

	it("no rows ⇒ no roles, no ids, authorize() denies", () => {
		const access = reducePermissions([]);
		expect(access.portalRole).toBeUndefined();
		expect(access.franchiseIds).toEqual([]);
		expect(authorize(access, { capability: "orders.view", franchiseId: 1 })).toBe(false);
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
	"orders.modify",
	"catering.view",
	"menu.edit",
	"promotions.edit",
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
