import { Router } from "express";
import { z } from "zod";
import { TargetGroupSchema } from "@zorgo/universal";
import { createMessageBlastJob } from "../messaging/producer";

const router = Router();

router.use((req, res, next) => {
	const secret = req.headers["x-zorgo-internal-secret"];
	if (!process.env.ZORGO_INTERNAL_SERVICE_SECRET) {
		res.status(503).json({ error: "Internal routes not configured" });
		return;
	}
	if (secret !== process.env.ZORGO_INTERNAL_SERVICE_SECRET) {
		res.status(401).json({ error: "Unauthorized" });
		return;
	}
	next();
});

const CreateAutoBlastBody = z.object({
	franchiseId: z.number(),
	targetGroup: TargetGroupSchema,
	dryRun: z.boolean().optional(),
});

router.post("/create-auto-blast", async (req, res) => {
	const parseResult = CreateAutoBlastBody.safeParse(req.body);
	if (!parseResult.success) {
		res.status(400).json({ error: "Invalid body", issues: parseResult.error.issues });
		return;
	}

	const { franchiseId, targetGroup, dryRun } = parseResult.data;
	const effectiveDryRun = dryRun ?? (process.env.MESSAGING_DRY_RUN ?? "true") === "true";

	try {
		const { blast } = await createMessageBlastJob(franchiseId, {
			type: "auto",
			targetGroup,
			dryRun: effectiveDryRun,
		});

		console.log(
			`[INTERNAL] Created auto blast ${blast.id} for franchise ${franchiseId}`,
		);
		res.json({ success: true, blastId: blast.id });
	} catch (err: any) {
		console.error(
			`[INTERNAL] Failed to create auto blast for franchise ${franchiseId}:`,
			err.message,
		);
		res.status(500).json({ error: "Failed to create blast" });
	}
});

export default router;
