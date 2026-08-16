import { Hono } from "hono";
import { z } from "zod";
import {
	CreateMarketerRunBodySchema,
	createPersonalMarketerRun,
	getBoss,
} from "@zorgo/backend/messaging";
import { authorize } from "@zorgo/universal";
import { supabase } from "../../lib/clients";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.post("/create-run", async (c) => {
	const auth = c.get("auth");
	if (!auth) return c.json({ ok: false, error: "Unauthorized" }, 401);

	const body = CreateMarketerRunBodySchema.parse(await c.req.json() ?? {});

	if (!authorize(auth, { franchiseId: body.franchiseId })) {
		return c.json({ ok: false, error: "No permission for this franchise" }, 403);
	}

	const { run, jobId } = await createPersonalMarketerRun(
		{ supabase, getBoss },
		{ ...body },
		auth.userId,
	);

	return c.json({ ok: true, runId: run.id, jobId, run }, 201);
});

app.get("/runs", async (c) => {
	const auth = c.get("auth");
	if (!auth?.franchiseIds) return c.json({ error: "No franchise permission found" }, 403);

	const limit = Math.max(1, Number(c.req.query("limit") || 50));

	const { data, error } = await supabase
		.from("personal_marketer_runs")
		.select("*")
		.in("franchise_id", auth.franchiseIds)
		.order("created_at", { ascending: false })
		.limit(limit);

	if (error) return c.json({ ok: false, error: error.message }, 500);

	return c.json({ ok: true, runs: data ?? [] });
});

app.get("/outbound", async (c) => {
	const auth = c.get("auth");
	if (!auth?.franchiseIds) return c.json({ error: "No franchise permission found" }, 403);

	const limit = Math.max(1, Number(c.req.query("limit") || 100));
	const runId = c.req.query("runId") ?? null;

	let query = supabase
		.from("outbound_messages")
		.select("*")
		.in("franchise_id", auth.franchiseIds)
		.order("created_at", { ascending: false })
		.limit(limit);

	if (runId) query = query.eq("run_id", runId);

	const { data, error } = await query;
	if (error) return c.json({ ok: false, error: error.message }, 500);

	return c.json({ ok: true, messages: data ?? [] });
});

app.get("/runs/:runId", async (c) => {
	const auth = c.get("auth");
	if (!auth?.franchiseIds) return c.json({ error: "No franchise permission found" }, 403);

	const runId = c.req.param("runId");
	const { data, error } = await supabase
		.from("personal_marketer_runs")
		.select("*")
		.eq("id", runId)
		.in("franchise_id", auth.franchiseIds)
		.single();

	if (error) return c.json({ error: "Run not found", details: error.message }, 404);

	return c.json({ ok: true, run: data });
});

export default app;
