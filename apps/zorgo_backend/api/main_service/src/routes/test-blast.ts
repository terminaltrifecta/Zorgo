import express from "express";
import { CreateBlastBodySchema } from "@zorgo/backend/messaging";
import { createMessageBlastJob } from "../messaging/producer";

const router = express.Router();

/**
 * POST /dev/test-blast?franchiseId=123
 *
 * Development-only endpoint for testing message blasts without JWT authentication.
 * Only available when NODE_ENV=development.
 *
 * Body: { targetGroup: "Regulars" | "BigBuyers" | "OneHitWonders", dryRun?: boolean }
 */
router.post("/", async (req, res) => {
	if (process.env.NODE_ENV !== "development") {
		res.status(403).json({
			error: "This endpoint is only available in development mode",
		});
		return;
	}

	try {
		const franchiseId = Number(req.query.franchiseId);
		if (!franchiseId || Number.isNaN(franchiseId)) {
			res.status(400).json({
				error: "Missing or invalid franchiseId query parameter",
			});
			return;
		}

		const request = CreateBlastBodySchema.parse(req.body);
		const { blast, jobId } = await createMessageBlastJob(
			franchiseId,
			request
		);

		res.status(201).json({
			ok: true,
			blastId: blast.id,
			jobId,
			blast,
		});
	} catch (error: any) {
		console.error("[DEV_TEST_BLAST] Error creating blast:", error);
		res.status(400).json({
			ok: false,
			error: "Failed to create test message blast",
			details: error?.message ?? String(error),
		});
	}
});

export default router;
