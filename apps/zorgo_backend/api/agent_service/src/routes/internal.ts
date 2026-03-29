import { Router } from "express";
import { EmitZorgoEventBodySchema } from "@zorgo/universal";
import { emitZorgoEvent } from "../engine/registry";

const router = Router();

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

router.post("/zorgo-events", async (req, res) => {
	const parseResult = EmitZorgoEventBodySchema.safeParse(req.body);
	if (!parseResult.success) {
		res.status(400).json({
			error: "Invalid body",
			issues: parseResult.error.issues,
		});
		return;
	}

	const { eventName, franchiseId, locationId, payload } = parseResult.data;

	try {
		await emitZorgoEvent(eventName, { 
			franchiseId: Number(franchiseId), 
			locationId: locationId != null ? Number(locationId) : undefined, 
			payload: payload ?? {} 
		});
		res.json({ success: true, eventName, franchiseId, locationId });
	} catch (err: any) {
		console.error("[INTERNAL] Failed to emit zorgo event:", err);
		res.status(500).json({ error: "Failed to emit event" });
	}
});

export default router;
