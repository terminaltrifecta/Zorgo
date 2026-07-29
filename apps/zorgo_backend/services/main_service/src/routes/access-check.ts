/**
 * Dev-only probe routes for the capability system (ZOR-377). One subroute per
 * capability, each guarded exactly the way a real endpoint would be, so access
 * can be tested end-to-end with real JWTs without touching business logic.
 *
 * Mounted under /dev, so devMiddleware already restricts it to development.
 * Expected status per role: docs/authentication.md.
 */

import { Hono } from "hono";
import { CAPABILITIES, can, MAP_AUTHORITATIVE, type Capability } from "@zorgo";
import { requireAccess, type AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

/** Unguarded — proves the caller authenticated, and shows what the JWT resolved to. */
app.get("/whoami", (c) => {
	const auth = c.get("auth");
	return c.json({
		data: {
			type: auth?.type ?? null,
			userId: auth?.userId ?? null,
			ztechRole: auth?.ztechRole ?? null,
			portalRole: auth?.portalRole ?? null,
			overrides: auth?.overrides ?? null,
			franchises: auth?.franchises ?? null,
			franchiseIds: auth?.franchiseIds ?? [],
			locationIds: auth?.locationIds ?? [],
		},
	});
});

const PROBES: Record<string, Capability> = {
	"orders-view": "orders.view",
	"orders-refund": "orders.refund",
	"orders-modify": "orders.modify",
	"catering-view": "catering.view",
	"catering-confirm": "catering.confirm",
	"menu-edit": "menu.edit",
	"staff-manage": "staff.manage",
};

for (const [path, capability] of Object.entries(PROBES)) {
	app.get(`/${path}`, requireAccess({ capability }), (c) =>
		c.json({ data: { capability, allowed: true } }),
	);
}

/**
 * Every capability id and whether this caller has it — one request, full picture.
 * `?franchiseId=` asks the question the way a route that knows its franchise
 * asks it, which is the only way to see a flipped capability differ per
 * franchise. Without it the answers are the flat role's, as they always were.
 */
app.get("/matrix", (c) => {
	const auth = c.get("auth");
	const raw = Number(c.req.query("franchiseId"));
	const franchiseId = Number.isInteger(raw) ? raw : null;
	const held = CAPABILITIES.filter((cap) => can(auth, cap, franchiseId));
	return c.json({
		data: {
			ztechRole: auth?.ztechRole ?? null,
			franchiseId,
			roleAtFranchise: (franchiseId != null && auth?.franchises?.[franchiseId]?.role) || null,
			flipped: [...MAP_AUTHORITATIVE],
			held,
		},
	});
});

export default app;
