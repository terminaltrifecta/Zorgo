import * as express from "express";
import {
	CreateMarketerRunBodySchema,
	createPersonalMarketerRun,
	getBoss,
} from "@zorgo/backend/messaging";
import { authContext } from "../middleware/auth";
import { supabase } from "../../lib/clients";

const router = express.Router();

router.get("/health", (req, res) => {
	res.json({
		status: "healthy",
		service: "marketing",
		timestamp: new Date().toISOString(),
	});
});

/**
 * POST /marketing/create-run
 *
 * Single creation surface for personal marketer runs.
 * Used by:
 *   - the scheduled agent trigger (source='agent')
 *   - future manual UI flows  (source='manual')
 *
 * Idempotent enough for retries via pg-boss singleton on the run id.
 */
router.post("/create-run", async (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		const auth = authContext.parse((req as any).auth);
		const body = CreateMarketerRunBodySchema.parse(req.body ?? {});
		const franchiseId = body.franchiseId ?? auth.franchiseIds[0];
		if (!franchiseId || !auth.franchiseIds.includes(franchiseId)) {
			res
				.status(403)
				.json({ ok: false, error: "No permission for this franchise" });
			return;
		}

		const { run, jobId } = await createPersonalMarketerRun(
			{ supabase, getBoss },
			{ ...body, franchiseId },
			auth.userId,
		);

		res.status(201).json({
			ok: true,
			runId: run.id,
			jobId,
			run,
		});
	} catch (error: any) {
		console.error("[MARKETING] Error creating personal marketer run:", error);
		res.status(400).json({
			ok: false,
			error: "Failed to create personal marketer run",
			details: error?.message ?? String(error),
		});
	}
});

router.get("/runs", async (req, res) => {
	try {
		const auth = authContext.parse((req as any).auth);
		const franchiseId = auth.franchiseIds?.[0];
		if (!franchiseId) {
			res.status(403).json({ error: "No franchise permission found" });
			return;
		}

		const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 50)));
		const { data, error } = await supabase
			.from("personal_marketer_runs")
			.select("*")
			.eq("franchise_id", franchiseId)
			.order("created_at", { ascending: false })
			.limit(limit);

		if (error) {
			res.status(500).json({ ok: false, error: error.message });
			return;
		}

		res.json({ ok: true, runs: data ?? [] });
	} catch (err: any) {
		res.status(500).json({ ok: false, error: err?.message ?? String(err) });
	}
});

router.get("/outbound", async (req, res) => {
	try {
		const auth = authContext.parse((req as any).auth);
		const franchiseId = auth.franchiseIds?.[0];
		if (!franchiseId) {
			res.status(403).json({ error: "No franchise permission found" });
			return;
		}

		const limit = Math.min(500, Math.max(1, Number(req.query.limit ?? 100)));
		const runId = req.query.runId ? String(req.query.runId) : null;

		let query = supabase
			.from("outbound_messages")
			.select("*")
			.eq("franchise_id", franchiseId)
			.order("created_at", { ascending: false })
			.limit(limit);

		if (runId) query = query.eq("run_id", runId);

		const { data, error } = await query;

		if (error) {
			res.status(500).json({ ok: false, error: error.message });
			return;
		}

		res.json({ ok: true, messages: data ?? [] });
	} catch (err: any) {
		res.status(500).json({ ok: false, error: err?.message ?? String(err) });
	}
});

router.get("/runs/:runId", async (req, res) => {
	try {
		const auth = authContext.parse((req as any).auth);
		const franchiseId = auth.franchiseIds?.[0];
		if (!franchiseId) {
			res.status(403).json({ error: "No franchise permission found" });
			return;
		}

		const { runId } = req.params;
		const { data, error } = await supabase
			.from("personal_marketer_runs")
			.select("*")
			.eq("id", runId)
			.eq("franchise_id", franchiseId)
			.single();

		if (error) {
			res.status(404).json({ error: "Run not found", details: error.message });
			return;
		}

		res.json({ ok: true, run: data });
	} catch (err: any) {
		res.status(500).json({ ok: false, error: err?.message ?? String(err) });
	}
});

router.options("/create-run", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
	res.status(200).end();
});

export default router;
