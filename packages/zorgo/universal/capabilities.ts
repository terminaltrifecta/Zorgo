import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";


// Two independent role axes: a franchise-side role (scoped to one franchise) and a
// Zorgo-side portal role (cross-franchise). One user can hold both. `as const` so each
// list yields both a zod enum and a TS union from a single declaration.
// FRANCHISE_ROLES is ordered most- to least-privileged: invites compare indices to stop
// a caller handing out more than they hold.
export const FRANCHISE_ROLES = ["owner", "manager", "staff"] as const;
export const PORTAL_ROLES = ["admin", "rep"] as const;

// The `.page.` segment IS the discriminator — avoids maintaining a second list of which
// capabilities are pages.
export const isPageCapability = (c: Capability): c is PageCapability => c.includes(".page.");

// Shared deny-everything literal so failed auth paths don't hand-roll their own empty shape.
export const NO_ACCESS: Access = { franchises: {}, franchiseIds: [], locationIds: [] };

// Single source of truth for every permission string in the system. `as const` makes a typo
// a typecheck failure instead of a silent deny at runtime.
export const CAPABILITIES = [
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
	"ztech.page.users",
	"ztech.page.ingredient-inventory",
	"ztech.page.batch-prep",
	"ztech.page.devices",
	"ztech.page.tables",

	"portal.page.sales",
	"portal.page.analytics",
	"portal.page.analytics.overview",
	"portal.page.analytics.devices",
	"portal.page.analytics.backend",
	"portal.page.analytics.website",

	"portal.page.settings",


	"orders.view",
	"orders.refund",
	"orders.modify",
	"catering.view",
	"catering.confirm",
	"menu.edit",
	"promotions.edit",
	"staff.manage",
	"notifications.manage_self",
	"notifications.receive",
] as const;


// Private: every ztech page a franchise-side role may open, owner included. Performance
// and orders are the only feature pages; franchises/locations are the selectors that
// reach them, and everything else on ztech is Zorgo-side.
const FRANCHISE_PAGES: Capability[] = [
	"ztech.page.franchises",
	"ztech.page.locations",
	"ztech.page.performance",
	"ztech.page.orders",
];

// Private: the screen `staff.manage` exists for. Deliberately not in FRANCHISE_PAGES —
// that list is the floor every franchise role stands on, and staff must not reach this.
const USER_MANAGEMENT_PAGES: Capability[] = ["ztech.page.users"];

// Private: manager is staff + extras, so the shared floor lives in exactly one place.
const STAFF_CAPABILITIES: Capability[] = [
	...FRANCHISE_PAGES,
	"orders.view",
	"catering.view",
	"notifications.manage_self",
];


// The role → capability defaults. `admin` is `"*"` rather than an exhaustive list, so a
// newly added capability is granted to Zorgo admins by default and denied to everyone
// else — including owner, whose pages are capped at FRANCHISE_PAGES.
export const ROLE_CAPABILITIES: Record<
	FranchiseRole | PortalRole,
	Capability[] | "*"
> = {
	owner: [
		...FRANCHISE_PAGES,
		...USER_MANAGEMENT_PAGES,
		...CAPABILITIES.filter((c) => !isPageCapability(c)),
	],
	admin: "*",
	rep: [
		"portal.page.sales",
		"portal.page.analytics",
		"portal.page.analytics.overview",
		"portal.page.analytics.devices",
		"portal.page.analytics.website",
		"orders.view",
		"notifications.manage_self",
	],
	manager: [
		...STAFF_CAPABILITIES,
		...USER_MANAGEMENT_PAGES,
		"orders.refund",
		"orders.modify",
		"catering.confirm",
		"staff.manage",
		"notifications.receive",
	],
	staff: STAFF_CAPABILITIES,
};


// Per-user deltas on top of the role defaults, stored as jsonb in `permissions.overrides`.
// Validated with zod because it arrives as untrusted JSON from the DB — and from the
// route that edits it, which is why it is exported.
export const overridesSchema = z.object({
	grant: z.array(z.enum(CAPABILITIES)).optional(),
	revoke: z.array(z.enum(CAPABILITIES)).optional(),
});

// One franchise's grant: the role, an optional narrowing to specific locations, and overrides.
const franchiseAccessSchema = z.object({
	role: z.enum(FRANCHISE_ROLES),
	locationIds: z.array(z.number()).optional(),
	overrides: overridesSchema.optional(),
});

// An invite IS a permissions row — written when the invite is sent, not when it is
// accepted — so it is stated in the row's own terms: one axis or the other, never both.
// `overrides` is deliberately absent: an invite hands out a role, not a hand-picked
// capability set.
export const inviteGrantSchema = z.union([
	z.object({ portal_role: z.enum(PORTAL_ROLES) }),
	z.object({
		franchise_id: z.number(),
		role: z.enum(FRANCHISE_ROLES),
		location_ids: z.array(z.number()).optional(),
	}),
]);

// Supabase Dashboard → Auth → Email link expiry. The grant itself never expires; only the
// link that lets someone reach it does, which is why "expired" is a clock over one row
// rather than a state anything stores.
const INVITE_LINK_TTL_MS = 24 * 60 * 60 * 1000;

export type InviteState = "active" | "pending" | "expired";

export function inviteState(user: {
	invited_at?: string | null;
	email_confirmed_at?: string | null;
}): InviteState {
	if (user.email_confirmed_at) return "active";
	if (!user.invited_at) return "pending";
	return Date.now() - Date.parse(user.invited_at) > INVITE_LINK_TTL_MS
		? "expired"
		: "pending";
}

// The full shape of a resolved caller — the only thing `authorize` reads. It's a schema, not
// a bare type, because it's parsed at trust boundaries (JWT claims, DB rows), and `Access` is
// inferred from it so the runtime check and the compile-time type can't drift apart.
export const authContextSchema = z.object({
	portalRole: z.enum(PORTAL_ROLES).nullish(),
	franchises: z.record(z.string(), franchiseAccessSchema).optional(),
	franchiseIds: z.array(z.number()),
	locationIds: z.array(z.number()),
	// Token-only claims, set at mint time by the gateway. Absent on access
	// resolved straight from the `permissions` table.
	type: z.enum(["device", "site", "dashboard"]).optional(),
	userId: z.string().optional(),
	deviceId: z.number().optional(),
	platform: z.string().optional(),
});



// Flattens N permission rows into one Access. Split out from resolveAccess so token minting
// can reuse it on rows it already has, and so it's testable without a DB.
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

// get permission/role data from the table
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

// make set of default permissions + overrides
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


// The one authorization predicate. The overloads exist to make the wrong call unspellable:
// each of the three real questions has different required arguments, and the shared
// implementation signature (which allows all of them) is deliberately not exported.

// 1. Tenant-only: "does this caller reach this franchise/location at all?" — no capability
//    to check, e.g. row-level scoping on a list endpoint.
export function authorize(
	ctx: Access | undefined,
	scope: TenantScope
): boolean;

// 2. Action: an action capability is meaningless without the tenant it applies to, so
//    franchiseId is required here (nullable, not optional — you must state there isn't one).
export function authorize(
	ctx: Access | undefined,
	scope: TenantScope & {
		capability: ActionCapability;
		franchiseId: number | null
	},
): boolean;

// 3. Page: nav/route visibility is tenant-independent — true if ANY grant allows it — so
//    passing a tenant here would be misleading and is rejected.
export function authorize(
	ctx: Access | undefined,
	scope: { capability: PageCapability },
): boolean;

export function authorize(
	ctx: Access | undefined,
	scope: TenantScope & { capability?: Capability },
): boolean {
	// do not for no context
	if (!ctx) return false;

	// always allow for admin
	if (ctx.portalRole === "admin") return true;

	const { capability } = scope;

	if (capability && isPageCapability(capability))
		return (
			resolveCapabilities(ctx.portalRole).has(capability) ||
			Object.values(ctx.franchises ?? {}).some((f) =>
				resolveCapabilities(f.role, f.overrides).has(capability),
			)
		);

	const reachesTenant =
		// if we're dealing with the portal and the user has a portal role
		(scope.portal === true && ctx.portalRole != null) ||

		// if user is accessing a resource scoped to a location
		(scope.locationId != null && (ctx.locationIds?.includes(scope.locationId) ?? false)) ||

		// if user is accessing a resource scoped to a franchise
		(scope.franchiseId != null && (ctx.franchiseIds?.includes(scope.franchiseId) ?? false));

	// can be extended to include user-level personal settings, like profile
	if (!reachesTenant) return false;


	if (!capability || ctx.type === "device") return true;

	const grant = scope.franchiseId == null ? undefined : ctx.franchises?.[scope.franchiseId];
	if (grant && resolveCapabilities(grant.role, grant.overrides).has(capability)) return true;

	// Portal roles union in on top: Zorgo staff are cross-franchise by design.
	return resolveCapabilities(ctx.portalRole).has(capability);
}


// Nobody hands out more than they hold. staff.manage alone is not enough on the franchise
// axis: a manager holds it, and without the rank check could invite a second account of
// their own as owner. Portal staff hold it without holding any franchise role, which is
// the cross-franchise grant the portal exists for.
// Lives beside `authorize` rather than in the invite route because the UI asks the same
// question to decide which rows are actionable — two copies of a rank rule drift.
export function canGrant(auth: Access | undefined, grant: InviteGrant): boolean {
	if ("portal_role" in grant)
		return authorize(auth, {
			portal: true,
			capability: "staff.manage",
			franchiseId: null,
		});

	if (!authorize(auth, { franchiseId: grant.franchise_id, capability: "staff.manage" }))
		return false;

	const callerRole = auth?.franchises?.[grant.franchise_id]?.role;
	if (!callerRole) return true;
	return FRANCHISE_ROLES.indexOf(grant.role) >= FRANCHISE_ROLES.indexOf(callerRole);
}


// The same "nobody hands out more than they hold" rule, asked of an override. It needs its
// own predicate because `grant` names capabilities directly and so steps around the role
// ladder canGrant ranks: without this a manager could hand themselves `menu.edit`, which
// no role they can assign carries. Revokes are unchecked — taking away is not escalation.
export function canGrantOverrides(
	auth: Access | undefined,
	franchiseId: number,
	overrides: CapabilityOverrides | null | undefined,
): boolean {
	return (overrides?.grant ?? []).every((capability) =>
		isPageCapability(capability)
			? authorize(auth, { capability })
			: authorize(auth, { franchiseId, capability }),
	);
}


// Everything below is derived, not declared — the const arrays and schemas above are the
// source of truth, so there is nothing here that can drift out of sync with them.

export type FranchiseRole = (typeof FRANCHISE_ROLES)[number];
export type PortalRole = (typeof PORTAL_ROLES)[number];

export type Capability = (typeof CAPABILITIES)[number];

// Splitting the union by the `.page.` segment is what lets the authorize overloads require a
// tenant for actions and forbid one for pages.
export type PageCapability = Extract<Capability, `${string}.page.${string}`>;
export type ActionCapability = Exclude<Capability, PageCapability>;

export type CapabilityOverrides = z.infer<typeof overridesSchema>;
export type InviteGrant = z.infer<typeof inviteGrantSchema>;
export type Access = z.infer<typeof authContextSchema>;

// The `permissions` table row, snake_case as it comes back from Postgres. A plain interface
// rather than a schema: it's our own table, and reducePermissions is the only consumer.
export interface PermissionRow {
	franchise_id: number | null;
	role: FranchiseRole | null;
	portal_role: PortalRole | null;
	location_ids: number[] | null;
	overrides: CapabilityOverrides | null;
}

// One row of `list_grants`: a permissions row joined to the auth user holding it. Only
// one of `role`/`portal_role` is ever set — which one depends on the axis queried.
export interface UserGrant extends Omit<PermissionRow, "franchise_id"> {
	user_id: string;
	email: string | null;
	name: string | null;
	avatar_url: string | null;
	invited_at: string | null;
	email_confirmed_at: string | null;
}

// Which tenant a request touches. One shape for every caller so adding a future scope
// dimension is a change here, not at every call site.
export interface TenantScope {
	franchiseId?: number | null;
	locationId?: number | null;
	portal?: boolean;
}
