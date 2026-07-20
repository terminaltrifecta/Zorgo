import { Hono } from "hono";
import {
	MetricRequestSchema,
	MetricResponseSchema,
	DEVELOPER_METRIC_IDS,
	isDeveloperEmail,
} from "@zorgo/universal";
import { metricsDispatcher } from "../metrics/dispatcher";
import { supabase } from "../../lib/clients";
import { getPool } from "../../lib/db";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.post("/", async (c) => {
	const rawBody = await c.req.json();
	const body = {
		...rawBody.request,
		windowWidth: rawBody.windowWidth,
		groupSize: rawBody.groupSize,
	};
	const parsed = MetricRequestSchema.safeParse(body);

	if (!parsed.success) {
		return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
	}

	const params = parsed.data;

	// Developer metrics require a verified developer JWT
	if (DEVELOPER_METRIC_IDS.has(params.metricId)) {
		const auth = c.get("auth");
		if (!auth || auth.type !== "dashboard" || !auth.userId) {
			return c.json({ error: "Developer metrics require authentication" }, 403);
		}
		const { data: { user }, error: userError } = await supabase.auth.admin.getUserById(auth.userId);
		if (userError || !user?.email || !isDeveloperEmail(user.email)) {
			return c.json({ error: "Access denied to developer metrics" }, 403);
		}
	}

	const handler = metricsDispatcher[params.metricId];
	const raw = await handler(params, getPool());
	const responseParse = MetricResponseSchema.safeParse(raw);
	if (!responseParse.success) {
		log.error({ err: responseParse.error.flatten() }, "Metrics response validation failed");
		return c.json({ error: "Failed to fetch metrics" }, 500);
	}

	return c.json(responseParse.data);
});

export default app;
