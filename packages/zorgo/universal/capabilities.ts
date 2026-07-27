import { z } from "zod";

// Capability-based access control for the dashboard (zorgo_site) and the
// services behind it. A *capability* is a stable id for one ability; a *role*
// is a named bundle of capabilities defined here in code. User rows store only
// a role + optional overrides — the effective set is computed at read time so
// redefining a role updates everyone at once. See ZOR-377.

// same type used in table permissions.role. gets rid of device roles.
export type FranchiseRole = "owner" | "manager" | "staff";
export type PortalRole = "admin" | "rep"

export const FRANCHISE_ROLES = ["owner", "manager", "staff"] as const;


// one row per scope
export interface PermissionRow {
	id: number;
	user_id: string;
	scope: "franchise" | "portal"
	scope_info: {
		role: FranchiseRole | PortalRole;
		franchise_ids?: number[]
		location_ids?: number[] // no location ids represents access to all
		grant?: Capability[] // user specific permissions that override capabilities associated with role
		revoke?: Capability[]
	}
}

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
 * Default capabilities per role — the single source of truth. `owner` gets a
 * wildcard so new capabilities are covered without editing this map.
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
		"ztech.page.franchises",
		"ztech.page.locations",
		"ztech.page.performance",
		"ztech.page.orders",
		"ztech.page.catering",
		"ztech.page.receipts",
		"ztech.page.ingredient-inventory",
		"ztech.page.batch-prep",
		"ztech.page.devices",
		"ztech.page.tables",
		"orders.view",
		"orders.refund",
		"orders.modify",
		"catering.view",
		"catering.confirm",
		"notifications.manage_self",
	],
	staff: [
		"ztech.page.franchises",
		"ztech.page.locations",
		"ztech.page.performance",
		"ztech.page.orders",
		"ztech.page.catering",
		"ztech.page.receipts",
		"orders.view",
		"catering.view",
		"notifications.manage_self",
	],
};

/** Per-user exceptions to a role's defaults, stored in `scope_info`. */
export interface CapabilityOverrides {
	grant?: Capability[];
	revoke?: Capability[];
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
 * Everything the gateway needs to mint a dashboard token, reduced from a
 * user's permission rows (one row per scope). Rows whose `scope_info` has no
 * `location_ids` mean full-franchise access — those franchises are listed in
 * `fullAccessFranchiseIds` for the caller to expand into concrete locations.
 */
export interface ResolvedAccess {
	ztechRole?: FranchiseRole;
	portalRole?: PortalRole;
	overrides?: CapabilityOverrides;
	franchiseIds: number[];
	locationIds: number[];
	fullAccessFranchiseIds: number[];
}

export function reducePermissions(
	rows: Pick<PermissionRow, "scope" | "scope_info">[],
): ResolvedAccess {
	const access: ResolvedAccess = {
		franchiseIds: [],
		locationIds: [],
		fullAccessFranchiseIds: [],
	};
	// ponytail: one row per scope is the table invariant; if it's ever violated the last row wins
	for (const row of rows) {
		const { role, franchise_ids = [], location_ids, grant, revoke } = row.scope_info;
		if (row.scope === "portal") {
			access.portalRole = role as PortalRole;
			continue;
		}
		access.ztechRole = role as FranchiseRole;
		if (grant?.length || revoke?.length) access.overrides = { grant, revoke };
		access.franchiseIds.push(...franchise_ids);
		if (location_ids?.length) access.locationIds.push(...location_ids);
		else access.fullAccessFranchiseIds.push(...franchise_ids);
	}
	access.franchiseIds = [...new Set(access.franchiseIds)];
	access.locationIds = [...new Set(access.locationIds)];
	return access;
}

/**
 * The auth context the gateway forwards to backend services. Single source of
 * truth — services parse the forwarded header with this schema and every app
 * infers `AuthContext` from it. `ztechRole` is the franchise role used for
 * capability checks; it is deliberately separate from the JWT `role` claim,
 * which Supabase uses to mark the user as authenticated.
 */
export const authContextSchema = z.object({
	type: z.enum(["device", "site", "dashboard"]),
	userId: z.string().optional(),
	franchiseIds: z.array(z.number()),
	locationIds: z.array(z.number()),
	deviceId: z.number().optional(),
	platform: z.string().optional(),
	portalRole: z.enum(["admin", "rep"]).nullish(),
	ztechRole: z.enum(FRANCHISE_ROLES).nullish(),
	overrides: z
		.object({
			grant: z.array(z.enum(CAPABILITIES)).optional(),
			revoke: z.array(z.enum(CAPABILITIES)).optional(),
		})
		.nullish(),
});

export type AuthContext = z.infer<typeof authContextSchema>;

/**
 * The check every surface calls, on whatever carries the user's roles — the
 * request's AuthContext on the backend, ResolvedAccess in zorgo_site. Unions
 * the franchise and portal scopes; no roles ⇒ always false, so a freshly
 * logged-in user with no permission rows can do nothing.
 *
 *   if (can(auth, "orders.refund")) renderRefundButton();
 */
export function can(
	ctx:
		| Pick<AuthContext, "ztechRole" | "portalRole" | "overrides">
		| ResolvedAccess
		| undefined,
	capability: Capability,
): boolean {
	if (!ctx) return false;
	if (resolveCapabilities(ctx.ztechRole, ctx.overrides).has(capability)) return true;
	return resolveCapabilities(ctx.portalRole).has(capability);
}

/**
 * Capability guard for hono routes in any backend service, run after the auth
 * middleware has set `auth`. Typed structurally so this package stays free of
 * a hono dependency.
 *
 *   app.post("/refund", requireCapability("orders.refund"), handler);
 *
 * Device tokens carry no role, so they would fail every check. They predate
 * capabilities and are already scoped by `locationIds`, so they pass through —
 * guarding a shared endpoint must not 403 every POS and kiosk in the field.
 */
export function requireCapability(capability: Capability) {
	return async (
		c: {
			get(key: "auth"): GuardContext | undefined;
			json(body: unknown, status: 403): Response;
		},
		next: () => Promise<void>,
	) => {
		const auth = c.get("auth");
		if (auth?.type === "device") return next();
		if (!can(auth, capability)) return c.json({ error: "Forbidden" }, 403);
		return next();
	};
}

type GuardContext = Pick<AuthContext, "ztechRole" | "portalRole" | "overrides"> &
	Partial<Pick<AuthContext, "type">>;
