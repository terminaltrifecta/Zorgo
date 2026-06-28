import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import {
	CreateMarketerRunBodySchema,
	createPersonalMarketerRun,
	getBoss,
} from "@zorgo/backend/messaging";
import { supabase } from "../../lib/clients";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const TestRunQuerySchema = z.object({
	franchiseId: z.coerce.number().int().positive(),
});

// Dev-only: kick off a personal marketer run without full JWT authentication
app.post("/", zValidator("query", TestRunQuerySchema), async (c) => {
	const { franchiseId } = c.req.valid("query");
	const body = CreateMarketerRunBodySchema.parse(await c.req.json() ?? {});

	const { run, jobId } = await createPersonalMarketerRun(
		{ supabase, getBoss },
		{ ...body, franchiseId },
	);

	return c.json({ ok: true, runId: run.id, jobId, run }, 201);
});

export default app;
