/**
 * Dev-only probe routes for the capability system (ZOR-377). One subroute per
 * capability, each guarded exactly the way a real endpoint would be, so access
 * can be tested end-to-end with real JWTs without touching business logic.
 *
 * Mounted under /dev, so devMiddleware already restricts it to development.
 * Expected status per role: docs/authentication.md.
 */

import { Hono } from "hono";
import { CAPABILITIES, can, type Capability } from "@zorgo";
import { requireCapability, type AppEnv } from "../middleware/auth";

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
	app.get(`/${path}`, requireCapability(capability), (c) =>
		c.json({ data: { capability, allowed: true } }),
	);
}

/** Every capability id and whether this caller has it — one request, full picture. */
app.get("/matrix", (c) => {
	const auth = c.get("auth");
	const held = CAPABILITIES.filter((cap) => can(auth, cap));
	return c.json({ data: { ztechRole: auth?.ztechRole ?? null, held } });
});

export default app;
