import express from "express";
import { CreateBlastBodySchema } from "@zorgo/backend/messaging";
import { authContext } from "../middleware/auth";
import { createMessageBlastJob } from "../messaging/producer";
import { supabase } from "../../lib/clients";
import { AuthContext } from "@zorgo/universal/interfaces";

const router = express.Router();

router.get("/health", (req, res) => {
	res.json({
		status: "healthy",
		service: "message-blasts",
		timestamp: new Date().toISOString(),
	});
});

/**
 * POST /message-blasts
 *
 * Creates a blast row + enqueues a single job in the big-blasts queue.
 * This endpoint is safe to run in dry-run mode (default).
 */
router.post("/", async (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		const auth = authContext.parse((req as any).auth);
		const franchiseId = auth.franchiseIds?.[0];
		if (!franchiseId) {
			res.status(403).json({ error: "No franchise permission found" });
			return;
		}

		const request = CreateBlastBodySchema.parse(req.body);
		const { blast, jobId } = await createMessageBlastJob(
			franchiseId,
			request,
			auth.userId,
		);

		res.status(201).json({
			ok: true,
			blastId: blast.id,
			jobId,
			blast,
		});
	} catch (error: any) {
		console.error("[MESSAGE_BLASTS] Error creating blast:", error);
		res.status(400).json({
			ok: false,
			error: "Failed to create message blast",
			details: error?.message ?? String(error),
		});
	}
});

/**
 * GET /message-blasts/logs → last N sent_messages_log rows (franchise-scoped)
 * GET /message-blasts/:blastId → blast row
 *
 * Note: /logs must be registered before /:blastId so Express doesn't
 * match "logs" as a dynamic blastId parameter.
 */
router.get("/logs", async (req, res) => {
	try {
		const auth = authContext.parse((req as any).auth);
		const franchiseId = auth.franchiseIds?.[0];
		if (!franchiseId) {
			res.status(403).json({ error: "No franchise permission found" });
			return;
		}

		const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 50)));

		const { data, error } = await supabase
			.from("sent_messages_log")
			.select("*")
			.eq("franchise_id", franchiseId)
			.order("sent_at", { ascending: false })
			.limit(limit);

		if (error) {
			res.status(500).json({ ok: false, error: error.message });
			return;
		}

		res.json({ ok: true, logs: data ?? [] });
	} catch (err: any) {
		res.status(500).json({ ok: false, error: err?.message ?? String(err) });
	}
});

router.get("/:blastId", async (req, res) => {
	try {
		const auth = authContext.parse((req as any).auth);
		const franchiseId = auth.franchiseIds?.[0];
		if (!franchiseId) {
			res.status(403).json({ error: "No franchise permission found" });
			return;
		}

		const { blastId } = req.params;
		const { data, error } = await supabase
			.from("message_blasts")
			.select("*")
			.eq("id", blastId)
			.eq("franchise_id", franchiseId)
			.single();

		if (error) {
			res
				.status(404)
				.json({ error: "Blast not found", details: error.message });
			return;
		}

		res.json({ ok: true, blast: data });
	} catch (err: any) {
		res.status(500).json({ ok: false, error: err?.message ?? String(err) });
	}
});

router.options("/", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
	res.status(200).end();
});

export default router;
