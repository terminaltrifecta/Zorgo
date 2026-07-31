import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

// Capability-based access control for the dashboard (zorgo_site) and the
// services behind it. A *capability* is a stable id for one ability; a *role*
// is a named bundle of capabilities defined here in code. User rows store only
// a role + optional overrides — the effective set is computed at read time so
// redefining a role updates everyone at once. See ZOR-377.
//
// The file reads in one direction: ids → roles → a permission row → the
// effective set → `authorize`, the single predicate every surface asks.

// same type used in table permissions.role. gets rid of device roles.
export const FRANCHISE_ROLES = ["owner", "manager", "staff"] as const;
export const PORTAL_ROLES = ["admin", "rep"] as const;

export type FranchiseRole = (typeof FRANCHISE_ROLES)[number];
export type PortalRole = (typeof PORTAL_ROLES)[number];

/**
 * Every capability id. Pages are coarse capabilities (`page.*`); actions are
 * fine-grained (`orders.refund`). The UI gates on the same ids the server
 * enforces. Add new ids here as features land.
 */
export const CAPABILITIES = [
	// ztech pages — one per navigable page, and the id is always
	// `ztech.page.<first route segment>`, so gating a route needs no lookup
	// table. Order matters: the first one a user holds is where they land.
	"ztech.page.franchises",
	"ztech.page.locations",
	"ztech.page.performance",
	"ztech.page.orders",
	"ztech.page.configure-location",
	"ztech.page.franchise-details",
	"ztech.page.integrations",
	"ztech.page.menu",
	"ztech.page.components",
	"ztech.page.catering",
	"ztech.page.promotions",
	"ztech.page.skills",
	"ztech.page.receipts",
	"ztech.page.ingredient-inventory",
	"ztech.page.batch-prep",
	"ztech.page.devices",
	"ztech.page.tables",

	"portal.page.sales",
	"portal.page.analytics", // analytic subroutes
	"portal.page.analytics.overview",
	"portal.page.analytics.devices",
	"portal.page.analytics.backend",
	"portal.page.analytics.website",

	"portal.page.settings",


	// api access
	"orders.view",
	"orders.refund",
	"orders.modify",
	"catering.view",
	"catering.confirm",
	"menu.edit",
	"promotions.edit",
	"staff.manage",
	"notifications.manage_self",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

/**
 * Page ids gate a route; every other id gates an action. The split is the whole
 * shape of the system: an action always happens *at* a franchise and is answered
 * by that franchise's role, while a page gate runs in middleware before any
 * franchise is selected and so asks the coarser question `authorize` documents.
 */
export type PageCapability = Extract<Capability, `${string}.page.${string}`>;
export type ActionCapability = Exclude<Capability, PageCapability>;

export const isPageCapability = (c: Capability): c is PageCapability => c.includes(".page.");

/** Everything `staff` holds, and the floor `manager` builds on. */
const STAFF_CAPABILITIES: Capability[] = [
	"ztech.page.franchises",
	"ztech.page.locations",
	"ztech.page.performance",
	"ztech.page.orders",
	"ztech.page.catering",
	"ztech.page.receipts",
	"orders.view",
	"catering.view",
	"notifications.manage_self",
];

/**
 * Default capabilities per role — the single source of truth. `owner` gets a
 * wildcard so new capabilities are covered without editing this map, and
 * `manager` is written as staff plus its additions so the two cannot drift.
 */
export const ROLE_CAPABILITIES: Record<
	FranchiseRole | PortalRole,
	Capability[] | "*"
> = {
	owner: "*",
	admin: "*",
	rep: [
		"portal.page.sales",
		"portal.page.analytics",
		"portal.page.analytics.overview",
		"portal.page.analytics.devices",
		"portal.page.analytics.website",
		"notifications.manage_self",
	],
	manager: [
		...STAFF_CAPABILITIES,
		"ztech.page.ingredient-inventory",
		"ztech.page.batch-prep",
		"ztech.page.devices",
		"ztech.page.tables",
		"orders.refund",
		"orders.modify",
		"catering.confirm",
	],
	staff: STAFF_CAPABILITIES,
};

/**
 * The wire format, and the only place these shapes are written down — every
 * type below is inferred from it, so a claim cannot drift from its parser.
 *
 * `accessSchema` is what answers an authorization question: the roles a caller
 * holds and the tenants they reach. `authContextSchema` adds what a *token*
 * carries on top, and is what the gateway signs and services parse.
 */
const overridesSchema = z.object({
	grant: z.array(z.enum(CAPABILITIES)).optional(),
	revoke: z.array(z.enum(CAPABILITIES)).optional(),
});

const franchiseAccessSchema = z.object({
	role: z.enum(FRANCHISE_ROLES),
	/** Absent means every location in the franchise. */
	locationIds: z.array(z.number()).optional(),
	overrides: overridesSchema.optional(),
});

const accessSchema = z.object({
	portalRole: z.enum(PORTAL_ROLES).nullish(),
	// Every franchise role the caller holds. Keys are franchise ids; JSON writes
	// them as strings and JS coerces on lookup, so `franchises[franchiseId]`
	// reads the same either side of the wire. Optional because device and site
	// tokens carry no roles at all.
	franchises: z.record(z.string(), franchiseAccessSchema).optional(),
	franchiseIds: z.array(z.number()),
	locationIds: z.array(z.number()),
	// Only tokens carry a type; a caller resolved straight from `permissions`
	// has none. Device tokens are the one caller that skips the capability half.
	type: z.enum(["device", "site", "dashboard"]).optional(),
});

/**
 * The auth context the gateway forwards to backend services. Services parse the
 * forwarded header with this schema and every app infers `AuthContext` from it.
 * The JWT `role` claim is Supabase's own and means only "authenticated"; the
 * roles that decide anything are in `franchises`.
 */
export const authContextSchema = accessSchema.extend({
	type: z.enum(["device", "site", "dashboard"]),
	userId: z.string().optional(),
	deviceId: z.number().optional(),
	platform: z.string().optional(),
});

/** Per-user exceptions to a role's defaults, stored in `permissions.overrides`. */
export type CapabilityOverrides = z.infer<typeof overridesSchema>;
/** A user's access to one franchise. Absent `locationIds` means all of them. */
export type FranchiseAccess = z.infer<typeof franchiseAccessSchema>;
/** Whatever carries a caller's roles — a parsed token, or a user's resolved rows. */
export type Access = z.infer<typeof accessSchema>;
export type AuthContext = z.infer<typeof authContextSchema>;

/** No role anywhere — the starting point for a signed-out or unpermissioned user. */
export const NO_ACCESS: Access = { franchises: {}, franchiseIds: [], locationIds: [] };

/**
 * One row of `permissions` as it now exists — one row per (user, franchise),
 * enforced by a unique index. A portal row carries `portal_role` and no
 * franchise; a franchise row carries `role` and a `franchise_id`. Null
 * `location_ids` means every location in the franchise.
 */
export interface PermissionRow {
	franchise_id: number | null;
	role: FranchiseRole | null;
	portal_role: PortalRole | null;
	location_ids: number[] | null;
	overrides: CapabilityOverrides | null;
}

/**
 * `franchises` is the only role model — a role per franchise, so an owner at A
 * and staff at B is expressible and is answered as two different people.
 */
export function reducePermissions(rows: PermissionRow[]): Access {
	const access: Access = { franchises: {}, franchiseIds: [], locationIds: [] };

	for (const row of rows) {
		if (row.portal_role) {
			access.portalRole = row.portal_role;
			continue;
		}
		if (row.franchise_id == null || !row.role) continue;

		access.franchises![row.franchise_id] = {
			role: row.role,
			...(row.location_ids?.length && { locationIds: row.location_ids }),
			...(row.overrides && { overrides: row.overrides }),
		};

		access.franchiseIds.push(row.franchise_id);
		if (row.location_ids?.length) access.locationIds.push(...row.location_ids);
	}

	access.franchiseIds = [...new Set(access.franchiseIds)];
	access.locationIds = [...new Set(access.locationIds)];
	return access;
}

/**
 * A user's roles and capability overrides. The one read of `permissions` —
 * middleware, AuthStore and the gateway all come through here.
 */
export async function resolveAccess(
	supabase: SupabaseClient,
	userId: string,
): Promise<Access> {
	const { data } = await supabase
		.from("permissions")
		.select("franchise_id, role, portal_role, location_ids, overrides")
		.eq("user_id", userId);

	return reducePermissions(data ?? []);
}

/**
 * Resolve the effective capability set for one role. Pure core used by every
 * surface — the gateway at mint time works from PermissionRows, middleware and
 * pages work from JWT claims, but both reduce to (role, overrides).
 */
export function resolveCapabilities(
	role: FranchiseRole | PortalRole | null | undefined,
	overrides?: CapabilityOverrides | null,
): Set<Capability> {
	if (!role) return new Set(); // no role ⇒ forbidden from everything
	const base = ROLE_CAPABILITIES[role];
	if (!base) return new Set(); // unrecognised role. deny rather than fall through empty
	const set = new Set<Capability>(base === "*" ? CAPABILITIES : base); // wildcard expands, so revoke still bites

	for (const c of overrides?.grant ?? []) set.add(c);
	for (const c of overrides?.revoke ?? []) set.delete(c);

	return set;
}

/**
 * All a page gate reads. A page asks no tenant question, so middleware can ask it
 * with roles alone — before a franchise is selected, and before a token exists.
 */
export type PageAccess = Pick<Access, "portalRole" | "franchises">;

/** Which tenant the question is about, and whether Zorgo staff may answer it. */
export interface TenantScope {
	franchiseId?: number | null;
	locationId?: number | null;
	/**
	 * Opts in to portal roles satisfying the tenant half. Zorgo staff are
	 * cross-franchise by design, but the allowance is per call rather than
	 * global, so guarding a route cannot silently widen it. `admin` needs no
	 * opt-in — see below.
	 */
	portal?: boolean;
}

/**
 * May this caller do this here. The one authorization predicate: every surface
 * asks it, and every rule below is stated only here.
 *
 *   authorize(auth, { locationId })                        // tenant only
 *   authorize(auth, { portal: true })                      // Zorgo staff gate
 *   authorize(auth, { capability: "orders.refund", franchiseId, locationId })
 *   authorize(access, { capability: "ztech.page.orders" }) // page, any franchise
 *
 * An action names the franchise it happens at, because that franchise's role is
 * what answers it — an owner at A who is staff at B is refused at B. The
 * franchise must come from the *resource*, never from client input (OWASP
 * API1:2023 BOLA); passing `null` for a resource whose franchise could not be
 * resolved denies, so it fails closed.
 *
 * A page carries no franchise: middleware runs before one is selected, so a page
 * gate is the union over every franchise the caller holds. That is the honest
 * bound — it keeps someone off a screen that would be empty for them, and the
 * endpoints the screen calls carry the real check.
 *
 * The overloads enforce that split, so an action id without a franchise and a
 * page id with one are both compile errors rather than silent widenings.
 */
export function authorize(ctx: Access | undefined, scope: TenantScope): boolean;
export function authorize(
	ctx: Access | undefined,
	scope: TenantScope & { capability: ActionCapability; franchiseId: number | null },
): boolean;
export function authorize(
	ctx: PageAccess | undefined,
	scope: { capability: PageCapability },
): boolean;
export function authorize(
	ctx: Partial<Access> | undefined,
	scope: TenantScope & { capability?: Capability },
): boolean {
	if (!ctx) return false;

	// The Zorgo developer role: a wildcard capability set and no franchise rows,
	// so gating it on the per-call opt-in would deny it everywhere the opt-in was
	// not remembered, which is most places. `rep` keeps the opt-in.
	if (ctx.portalRole === "admin") return true;

	const { capability } = scope;

	if (capability && isPageCapability(capability))
		return (
			resolveCapabilities(ctx.portalRole).has(capability) ||
			Object.values(ctx.franchises ?? {}).some((f) =>
				resolveCapabilities(f.role, f.overrides).has(capability),
			)
		);

	// Tenant half: does this caller reach the thing the request is about. Scopes
	// are OR'd and an empty scope is false, so a resource whose franchise could
	// not be resolved is refused rather than allowed.
	const reachesTenant =
		(scope.portal === true && ctx.portalRole != null) ||
		(scope.locationId != null && (ctx.locationIds?.includes(scope.locationId) ?? false)) ||
		(scope.franchiseId != null && (ctx.franchiseIds?.includes(scope.franchiseId) ?? false));
	if (!reachesTenant) return false;

	// Device tokens carry no role, so they would fail every capability check.
	// They predate capabilities and are already scoped by `locationIds`, so they
	// skip that half — a shared endpoint must not 403 every POS and kiosk in the
	// field. The tenant half above still applies to them.
	if (!capability || ctx.type === "device") return true;

	const grant = scope.franchiseId == null ? undefined : ctx.franchises?.[scope.franchiseId];
	if (grant && resolveCapabilities(grant.role, grant.overrides).has(capability)) return true;

	// Portal roles union in on top: Zorgo staff are cross-franchise by design.
	return resolveCapabilities(ctx.portalRole).has(capability);
}
