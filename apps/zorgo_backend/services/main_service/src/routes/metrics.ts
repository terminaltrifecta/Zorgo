import { Hono } from "hono";
import {
	MetricRequestSchema,
	MetricResponseSchema
} from "@zorgo/universal";
import { metricsDispatcher } from "../metrics/dispatcher";
import { getPool } from "../../lib/db";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const FRANCHISE_OPTIONAL_METRICS = new Set(["fleet_health", "event_histogram"]);

app.post("/", async (c) => {
	const rawBody = await c.req.json();
	const parsed = MetricRequestSchema.safeParse(rawBody);

	if (!parsed.success) {
		return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
	}

	const params = parsed.data;

	if (!FRANCHISE_OPTIONAL_METRICS.has(params.metricId) && params.franchiseId == null) {
		return c.json({ error: "franchiseId is required for this metric" }, 400);
	}

	// Portal staff read across franchises by design, so a fleet-wide metric — one
	// with no franchiseId to check — is portal-only. Everyone else is held to
	// their own franchises.
	const auth = c.get("auth");
	const franchiseId = params.franchiseId != null ? Number(params.franchiseId) : null;
	const inScope = franchiseId != null && (auth?.franchiseIds.includes(franchiseId) ?? false);
	if (!inScope && !auth?.portalRole) {
		return c.json({ error: "Forbidden" }, 403);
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
