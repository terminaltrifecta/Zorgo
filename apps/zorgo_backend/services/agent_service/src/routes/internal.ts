import { Router } from "express";

const router = Router();

// Router-level shared-secret guard. It currently protects no routes — /zorgo-events was
// deleted when events moved onto the durable AGENT_EVENTS queue — and is kept so anything
// mounted here later is guarded by default rather than by remembering to add it.
router.use((req, res, next) => {
	const secret = req.headers["x-zorgo-internal-secret"];
	if (!process.env.ZORGO_INTERNAL_SERVICE_SECRET) {
		console.warn("[INTERNAL] ZORGO_INTERNAL_SERVICE_SECRET not configured");
		res.status(503).json({ error: "Internal routes not configured" });
		return;
	}
	if (secret !== process.env.ZORGO_INTERNAL_SERVICE_SECRET) {
		res.status(401).json({ error: "Unauthorized" });
		return;
	}
	next();
});

export default router;
