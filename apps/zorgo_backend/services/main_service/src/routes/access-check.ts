/**
 * Dev-only probe routes for the capability system (ZOR-377). One subroute per
 * capability, each guarded exactly the way a real endpoint would be, so access
 * can be tested end-to-end with real JWTs without touching business logic.
 *
 * Mounted under /dev, so devMiddleware already restricts it to development.
 * Expected status per role: docs/authentication.md.
 */

import { Hono, type Context } from "hono";
import {
	CAPABILITIES,
	can,
	canPage,
	type ActionCapability,
	type PageCapability,
} from "@zorgo";
import { requireAccess, type AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

/** Unguarded — proves the caller authenticated, and shows what the JWT resolved to. */
app.get("/whoami", (c) => {
	const auth = c.get("auth");
	return c.json({
		data: {
			type: auth?.type ?? null,
			userId: auth?.userId ?? null,
			portalRole: auth?.portalRole ?? null,
			franchises: auth?.franchises ?? null,
			franchiseIds: auth?.franchiseIds ?? [],
			locationIds: auth?.locationIds ?? [],
		},
	});
});

/**
 * A probe has no resource to derive a franchise from, so it reads
 * `?franchiseId=` — acceptable here and nowhere else, because a real route
 * taking the franchise from the client is the BOLA the guard exists to prevent.
 */
const franchiseFromQuery = (c: Context<AppEnv>) => {
	const raw = Number(c.req.query("franchiseId"));
	return Number.isInteger(raw) ? raw : null;
};

const PROBES: Record<string, ActionCapability> = {
	"orders-view": "orders.view",
	"orders-modify": "orders.modify",
	"orders-refund": "orders.refund",
	"catering-view": "catering.view",
	"catering-confirm": "catering.confirm",
	"menu-edit": "menu.edit",
	"staff-manage": "staff.manage",
};

for (const [path, capability] of Object.entries(PROBES)) {
	app.get(`/${path}`, requireAccess({ capability, franchiseOf: franchiseFromQuery }), (c) =>
		c.json({ data: { capability, allowed: true } }),
	);
}

const isPage = (cap: string): cap is PageCapability => cap.includes(".page.");

/**
 * Every capability id and whether this caller has it — one request, full picture.
 * Actions are asked at `?franchiseId=`, the way a route that knows its franchise
 * asks them, so the same caller answers differently per franchise. Pages carry no
 * franchise and are listed separately, matching how middleware gates them.
 */
app.get("/matrix", (c) => {
	const auth = c.get("auth");
	const raw = Number(c.req.query("franchiseId"));
	const franchiseId = Number.isInteger(raw) ? raw : null;
	return c.json({
		data: {
			franchiseId,
			roleAtFranchise: (franchiseId != null && auth?.franchises?.[franchiseId]?.role) || null,
			franchises: auth?.franchises ?? null,
			heldActions: CAPABILITIES.filter(
				(cap): cap is ActionCapability => !isPage(cap) && can(auth, cap, franchiseId),
			),
			heldPages: CAPABILITIES.filter((cap) => isPage(cap) && canPage(auth, cap)),
		},
	});
});

export default app;
