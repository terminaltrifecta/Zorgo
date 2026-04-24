import express from "express";
import { z } from "zod";
import {
	createPersonalMarketerRun,
	getBoss,
	makeCreateRunSchema,
} from "@zorgo/backend/messaging";
import { supabase } from "../../lib/clients";

const router = express.Router();

const TestRunQuerySchema = z.object({
	franchiseId: z.coerce.number().int().positive(),
});

/**
 * POST /dev/test-run?franchiseId=123
 *
 * Development-only endpoint for kicking off a personal marketer run
 * without JWT authentication. Only available when NODE_ENV=development.
 *
 * Body: same shape as `CreateMarketerRunBodySchema` minus `franchiseId`,
 * which comes from the query string. All fields are optional and have
 * sensible defaults.
 */
router.post("/", async (req, res) => {
	if (process.env.NODE_ENV !== "development") {
		res.status(403).json({
			error: "This endpoint is only available in development mode",
		});
		return;
	}

	try {
		const { franchiseId } = TestRunQuerySchema.parse(req.query);

		const request = makeCreateRunSchema({ franchiseIds: [franchiseId] }).parse({
			...(req.body ?? {}),
			franchiseId,
		});

		const { run, jobId } = await createPersonalMarketerRun(
			{ supabase, getBoss },
			request,
		);

		res.status(201).json({
			ok: true,
			runId: run.id,
			jobId,
			run,
		});
	} catch (error: any) {
		console.error("[DEV_TEST_RUN] Error creating run:", error);
		res.status(400).json({
			ok: false,
			error: "Failed to create test marketer run",
			details: error?.message ?? String(error),
		});
	}
});

export default router;
