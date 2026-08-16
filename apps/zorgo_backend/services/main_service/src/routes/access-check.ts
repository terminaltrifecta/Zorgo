/**
 * Dev-only probe routes for the capability system (ZOR-377), so access can be
 * tested end-to-end with real JWTs without touching business logic.
 *
 * Mounted under /dev, so devMiddleware already restricts it to development.
 * Expected results per role: docs/authentication.md.
 */

import { Hono } from "hono";
import { CAPABILITIES, authorize, isPageCapability, type ActionCapability } from "@zorgo";
import type { AppEnv } from "../middleware/auth";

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
 * Every capability id and whether this caller has it — one request, full picture.
 * Actions are asked at `?franchiseId=`, the way a route that knows its franchise
 * asks them, so the same caller answers differently per franchise. A probe has no
 * resource to derive that franchise from, which is acceptable here and nowhere
 * else: a real route taking the franchise from the client is the BOLA the guard
 * exists to prevent. Pages carry no franchise, matching how middleware gates them.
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
				(cap): cap is ActionCapability =>
					!isPageCapability(cap) && authorize(auth, { capability: cap, franchiseId }),
			),
			heldPages: CAPABILITIES.filter(
				(cap) => isPageCapability(cap) && authorize(auth, { capability: cap }),
			),
		},
	});
});

export default app;
