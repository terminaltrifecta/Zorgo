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


/**
 * One row of `permissions` as it now exists — one row per (user, franchise),
 * enforced by a unique index. A portal row carries `portal_role` and no
 * franchise; a franchise row carries `role` and a `franchise_id`. Null
 * `location_ids` means every location in the franchise.
 */
export interface PermissionRow {
	user_id: string;
	franchise_id: number | null;
	role: FranchiseRole | null;
	portal_role: PortalRole | null;
	location_ids: number[] | null;
	overrides: CapabilityOverrides | null;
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

/** A user's access to one franchise. Absent `locationIds` means all of them. */
export interface FranchiseAccess {
	role: FranchiseRole;
	locationIds?: number[];
	overrides?: CapabilityOverrides;
}

/**
 * Everything the gateway needs to mint a dashboard token, reduced from a user's
 * permission rows.
 *
 * `franchises` is the target model — a role per franchise, so an owner at A and
 * staff at B is expressible. It is authoritative for the capabilities on
 * `MAP_AUTHORITATIVE` and only where a franchise is named; everything else still
 * reads the flat `ztechRole`/`overrides` below, which collapse every franchise
 * to one role. Sequence step 6 empties the flat side one capability at a time;
 * step 7 deletes it. See docs/authorization-audit.md §6.
 */
export interface ResolvedAccess {
	franchises: Record<number, FranchiseAccess>;
	ztechRole?: FranchiseRole;
	portalRole?: PortalRole;
	overrides?: CapabilityOverrides;
	franchiseIds: number[];
	locationIds: number[];
	fullAccessFranchiseIds: number[];
}

export function reducePermissions(rows: PermissionRow[]): ResolvedAccess {
	const access: ResolvedAccess = {
		franchises: {},
		franchiseIds: [],
		locationIds: [],
		fullAccessFranchiseIds: [],
	};

	for (const row of rows) {
		if (row.portal_role) {
			access.portalRole = row.portal_role;
			continue;
		}
		if (row.franchise_id == null || !row.role) continue;

		access.franchises[row.franchise_id] = {
			role: row.role,
			...(row.location_ids?.length && { locationIds: row.location_ids }),
			...(row.overrides && { overrides: row.overrides }),
		};

		// Flat shape, still authoritative. Last row wins, as it always has.
		access.ztechRole = row.role;
		if (row.overrides) access.overrides = row.overrides;
		access.franchiseIds.push(row.franchise_id);
		if (row.location_ids?.length) access.locationIds.push(...row.location_ids);
		else access.fullAccessFranchiseIds.push(row.franchise_id);
	}

	access.franchiseIds = [...new Set(access.franchiseIds)];
	access.locationIds = [...new Set(access.locationIds)];
	return access;
}

const overridesSchema = z.object({
	grant: z.array(z.enum(CAPABILITIES)).optional(),
	revoke: z.array(z.enum(CAPABILITIES)).optional(),
});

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
	overrides: overridesSchema.nullish(),
	// The per-franchise roles `can()` reads for a flipped capability. Keys are
	// franchise ids; JSON writes them as strings and JS coerces on lookup, so
	// `franchises[franchiseId]` reads the same either side of the wire. Optional
	// because device and site tokens carry no roles at all.
	franchises: z
		.record(
			z.string(),
			z.object({
				role: z.enum(FRANCHISE_ROLES),
				locationIds: z.array(z.number()).optional(),
				overrides: overridesSchema.optional(),
			}),
		)
		.optional(),
});

export type AuthContext = z.infer<typeof authContextSchema>;

/**
 * Capabilities answered from the per-franchise `franchises` map rather than the
 * flat `ztechRole`. Sequence step 6 moves ids onto this list one at a time, most
 * dangerous first, so each flip is revertible by deleting a line. When the list
 * covers every capability the flat role can be deleted (step 7).
 *
 * A flip only bites where a franchise is actually known — see `can()`.
 */
export const MAP_AUTHORITATIVE: ReadonlySet<Capability> = new Set<Capability>([
	"orders.refund",
	"catering.confirm",
]);

/**
 * The check every surface calls, on whatever carries the user's roles — the
 * request's AuthContext on the backend, ResolvedAccess in zorgo_site. Unions
 * the franchise and portal scopes; no roles ⇒ always false, so a freshly
 * logged-in user with no permission rows can do nothing.
 *
 *   if (can(auth, "orders.refund")) renderRefundButton();
 *   if (can(auth, "orders.refund", order.franchise_id)) processRefund();
 *
 * `franchiseId` is what makes a flipped capability per-franchise: given one, a
 * flipped id is answered by that franchise's own role, so an owner at A who is
 * staff at B is refused at B. Omit it — page gates in the dashboard have no
 * franchise to pass — and the flat role answers as it always has. A caller with
 * no entry for the franchise is denied: the map is the whole grant, so a missing
 * entry is an absent one, not an unknown one.
 */
export function can(
	ctx:
		| Pick<AuthContext, "ztechRole" | "portalRole" | "overrides">
		| ResolvedAccess
		| undefined,
	capability: Capability,
	franchiseId?: number | null,
): boolean {
	if (!ctx) return false;

	const franchises = "franchises" in ctx ? ctx.franchises : undefined;
	if (franchiseId != null && franchises && MAP_AUTHORITATIVE.has(capability)) {
		const grant = franchises[franchiseId];
		if (grant && resolveCapabilities(grant.role, grant.overrides).has(capability)) return true;
	} else if (resolveCapabilities(ctx.ztechRole, ctx.overrides).has(capability)) {
		return true;
	}

	return resolveCapabilities(ctx.portalRole).has(capability);
}

/**
 * The tenant check: does this caller reach the thing this request is about.
 * Scopes are OR'd, and an empty scope is false, so it fails closed — a resource
 * whose franchise could not be resolved is refused rather than allowed.
 *
 * Callers that already hold the resource use this directly; `requireAccess`
 * below is the same check as middleware for routes that can name the franchise
 * from the request alone. Either way the rule lives here once.
 *
 * `portal` opts in to Zorgo staff, who are cross-franchise by design. Only
 * dashboard tokens ever carry `portalRole`, so the option needs no type check.
 */
export function hasAccess(
	auth: Partial<Pick<AuthContext, "franchiseIds" | "locationIds" | "portalRole">> | undefined,
	scope: { franchiseId?: number | null; locationId?: number | null; portal?: boolean },
): boolean {
	if (scope.portal && auth?.portalRole) return true;
	if (scope.locationId != null && auth?.locationIds?.includes(scope.locationId)) return true;
	if (scope.franchiseId != null && auth?.franchiseIds?.includes(scope.franchiseId)) return true;
	return false;
}

/**
 * Authorization guard for hono routes in any backend service, run after the
 * auth middleware has set `auth`. Typed structurally so this package stays free
 * of a hono dependency.
 *
 *   app.post("/refund", requireAccess({ capability: "orders.refund" }), handler);
 *   app.use("/:franchiseId/*", requireAccess({ franchiseOf: fromParam }), handler);
 *
 * The two halves are separate jobs and either may be omitted. `franchiseOf` is
 * the tenant check — does the caller belong to the franchise this request is
 * about — and it must derive the franchise from the *resource*, never from
 * client input (OWASP API1:2023 BOLA); returning null is a 403, so it fails
 * closed when the resource cannot be resolved. `capability` is the role check.
 *
 * `portal` opts a route into portal roles satisfying the tenant check. Zorgo
 * staff are cross-franchise by design, but the allowance is per route rather
 * than global, so converting a route to this guard cannot silently widen it.
 *
 * Device tokens carry no role, so they would fail every capability check. They
 * predate capabilities and are already scoped by `locationIds`, so they skip
 * that half — guarding a shared endpoint must not 403 every POS and kiosk in
 * the field. They do carry `franchiseIds`, so the tenant half still applies.
 */
export function requireAccess<C extends GuardRequest = GuardRequest>(options: {
	capability?: Capability;
	franchiseOf?: (c: C) => number | null | Promise<number | null>;
	portal?: boolean;
}) {
	return async (c: C, next: () => Promise<void>) => {
		const auth = c.get("auth");

		// Resolved once and handed to the capability check: a route that names its
		// franchise gets per-franchise answers for flipped capabilities for free.
		const franchiseId = options.franchiseOf ? await options.franchiseOf(c) : null;

		if (options.franchiseOf && !hasAccess(auth, { franchiseId, portal: options.portal }))
			return c.json({ error: "Forbidden" }, 403);

		if (
			options.capability &&
			auth?.type !== "device" &&
			!can(auth, options.capability, franchiseId)
		)
			return c.json({ error: "Forbidden" }, 403);

		return next();
	};
}

type GuardContext = Pick<AuthContext, "ztechRole" | "portalRole" | "overrides"> &
	Partial<Pick<AuthContext, "type" | "franchiseIds" | "locationIds">>;

type GuardRequest = {
	get(key: "auth"): GuardContext | undefined;
	json(body: unknown, status: 403): Response;
};
