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
 * `franchises` is the only role model — a role per franchise, so an owner at A
 * and staff at B is expressible and is answered as two different people. Keyed
 * by string because JSON writes it that way; a numeric index reads the same
 * entry either side of the wire.
 */
export interface ResolvedAccess {
	franchises: Record<string, FranchiseAccess>;
	portalRole?: PortalRole;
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
 * infers `AuthContext` from it. The JWT `role` claim is Supabase's own and means
 * only "authenticated"; the roles that decide anything are in `franchises`.
 */
export const authContextSchema = z.object({
	type: z.enum(["device", "site", "dashboard"]),
	userId: z.string().optional(),
	franchiseIds: z.array(z.number()),
	locationIds: z.array(z.number()),
	deviceId: z.number().optional(),
	platform: z.string().optional(),
	portalRole: z.enum(["admin", "rep"]).nullish(),
	// Every franchise role the caller holds. Keys are franchise ids; JSON writes
	// them as strings and JS coerces on lookup, so `franchises[franchiseId]`
	// reads the same either side of the wire. Optional because device and site
	// tokens carry no roles at all.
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
 * Page ids gate a route; every other id gates an action. The split is the whole
 * shape of the system: an action always happens *at* a franchise and is answered
 * by that franchise's role, while a page gate runs in middleware before any
 * franchise is selected and so asks the coarser question below.
 */
export type PageCapability = Extract<Capability, `${string}.page.${string}`>;
export type ActionCapability = Exclude<Capability, PageCapability>;

/** Whatever carries the caller's roles — an AuthContext on the backend, a ResolvedAccess in zorgo_site. */
type CanContext =
	| { portalRole?: PortalRole | null; franchises?: Record<string, FranchiseAccess> }
	| undefined;

/**
 * Can this caller take this action at this franchise. The franchise is required
 * and answers the question alone, so an owner at A who is staff at B is refused
 * at B:
 *
 *   if (can(auth, "orders.refund", order.franchise_id)) processRefund();
 *
 * Null is accepted, for a resource whose franchise could not be resolved, and
 * denies — as does a franchise absent from the map, since a missing entry is an
 * absent grant rather than an unknown one. Portal roles union in on top: Zorgo
 * staff are cross-franchise by design.
 */
export function can(
	ctx: CanContext,
	capability: ActionCapability,
	franchiseId: number | null,
): boolean {
	if (!ctx) return false;

	const grant = franchiseId == null ? undefined : ctx.franchises?.[franchiseId];
	if (grant && resolveCapabilities(grant.role, grant.overrides).has(capability)) return true;

	return resolveCapabilities(ctx.portalRole).has(capability);
}

/**
 * May this caller open this page anywhere. Middleware runs before a franchise is
 * selected, so a page gate is the union over every franchise the caller holds —
 * holding the page at one of them is enough to reach the screen, and the
 * per-franchise question is asked inside the page, where the selection exists.
 *
 * That is the honest bound: this gate keeps someone off a screen that would be
 * empty for them, and the endpoints the screen calls carry the real check.
 */
export function canPage(ctx: CanContext, page: PageCapability): boolean {
	if (!ctx) return false;
	if (resolveCapabilities(ctx.portalRole).has(page)) return true;

	return Object.values(ctx.franchises ?? {}).some((f) =>
		resolveCapabilities(f.role, f.overrides).has(page),
	);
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
 *   app.post("/refund", requireAccess({ capability: "orders.refund", franchiseOf: fromOrder }), handler);
 *   app.use("/:franchiseId/*", requireAccess({ franchiseOf: fromParam }), handler);
 *
 * `franchiseOf` is the tenant check — does the caller belong to the franchise
 * this request is about — and it must derive the franchise from the *resource*,
 * never from client input (OWASP API1:2023 BOLA); returning null is a 403, so it
 * fails closed when the resource cannot be resolved. It is required, because
 * `capability` is answered by the franchise and a route that cannot name one has
 * no question to ask.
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
	capability?: ActionCapability;
	franchiseOf: (c: C) => number | null | Promise<number | null>;
	portal?: boolean;
}) {
	return async (c: C, next: () => Promise<void>) => {
		const auth = c.get("auth");

		// Resolved once and handed to both halves: the tenant check asks whether the
		// caller reaches this franchise, the capability check what they may do there.
		const franchiseId = await options.franchiseOf(c);

		if (!hasAccess(auth, { franchiseId, portal: options.portal }))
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

type GuardContext = Pick<AuthContext, "portalRole"> &
	Partial<Pick<AuthContext, "type" | "franchiseIds" | "locationIds" | "franchises">>;

type GuardRequest = {
	get(key: "auth"): GuardContext | undefined;
	json(body: unknown, status: 403): Response;
};
