import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { Queue } from "bullmq";
import { SourceSchema } from "@zorgo";
import type { EventRow } from "@zorgo";
import type { AppEnv, AuthContext } from "../middleware/auth";
import { getPool } from "../../lib/db";
import { paginate } from "../../lib/pagination";
import { cached } from "../../lib/cache";

const BodySchema = z.object({
	source: SourceSchema,
	severity: z.enum(["debug", "info", "warn", "error"]),
	event_name: z.string().min(1),
	payload: z.record(z.string(), z.unknown()),
	stack_trace: z.string().nullable().optional(),
	session_id: z.string().nullable().optional(),
	request_id: z.string().nullable().optional(),
});

const connection = { url: process.env.REDIS_URL! };
export const eventsQueue = new Queue("events", { connection });

function validateSource(auth: AuthContext, source: z.infer<typeof SourceSchema>): boolean {
	// ponytail: expand authContext types when zorgo_site/developer_dashboard become distinct auth types
	// (site→restaurant_site, dashboard→zorgo_site, developer_dashboard new type)
	if (auth.type === "device") return auth.platform === source;
	if (auth.type === "site") return source === "restaurant_site";
	if (auth.type === "dashboard") return source === "zorgo_site" || source === "developer_dashboard";
	return false;
}

const app = new Hono<AppEnv>();

app.post("/", zValidator("json", BodySchema), async (c) => {
	const body = c.req.valid("json");
	const auth = c.get("auth");

	if (!auth) return c.json({ error: "Unauthorized" }, 401);
	if (!validateSource(auth, body.source)) return c.json({ error: "Source does not match auth context" }, 403);

	await eventsQueue.add("event", {
		...body,
		device_id: auth.deviceId ?? null,
		location_id: auth.locationIds[0] ?? null,
		franchise_id: auth.franchiseIds[0] ?? null,
		user_id: auth.userId ?? null,
	});

	return c.json({ ok: true });
});

const QuerySchema = z.object({
	deviceId:    z.coerce.number().int().positive().optional(),
	franchiseId: z.coerce.number().int().positive().optional(),
	startDate:   z.iso.datetime(),
	endDate:     z.iso.datetime(),
	severity:    z.string().optional(), // comma-separated: debug,info,warn,error
	source:      z.string().optional(), // comma-separated sources
	eventName:   z.string().optional(),
	requestId:   z.uuid().optional(),
	page:        z.coerce.number().int().min(1).default(1),
	pageSize:    z.coerce.number().int().min(1).max(200).default(50),
});

app.get("/", zValidator("query", QuerySchema), async (c) => {
	const q = c.req.valid("query");
	const pool = getPool();

	const deviceId    = q.deviceId ?? null;
	// ponytail: skip franchise filter when deviceId is set — device already uniquely scopes the query
	const franchiseId = deviceId != null ? null : (q.franchiseId ?? null);
	const severities  = q.severity?.split(",").filter(Boolean) ?? null;
	const sources     = q.source?.split(",").filter(Boolean) ?? null;
	const eventName   = q.eventName ?? null;
	const requestId   = q.requestId ?? null;

	const where = `
		WHERE created_at BETWEEN $1 AND $2
		  AND ($3::bigint IS NULL OR franchise_id = $3)
		  AND ($4::bigint IS NULL OR device_id = $4)
		  AND ($5::text[] IS NULL OR severity = ANY($5))
		  AND ($6::text[] IS NULL OR source = ANY($6))
		  AND ($7::text IS NULL OR event_name = $7)
		  AND ($8::uuid IS NULL OR request_id = $8)
	`;
	const baseParams = [q.startDate, q.endDate, franchiseId, deviceId, severities, sources, eventName, requestId];

	const cacheKeyStr = `events:${JSON.stringify(baseParams)}:p${q.page}:${q.pageSize}`;

	const result = await cached(cacheKeyStr, 30, () =>
		paginate<EventRow>(
			q.page,
			q.pageSize,
			(limit, offset) =>
				pool
					.query(
						`SELECT id, created_at, severity, event_name, source, device_id,
						        session_id, request_id, franchise_id, location_id, user_id,
						        payload, stack_trace
						 FROM events ${where}
						 ORDER BY created_at DESC
						 LIMIT $9 OFFSET $10`,
						[...baseParams, limit, offset],
					)
					.then((r) => r.rows as EventRow[]),
			() =>
				pool
					.query<{ total: number }>(`SELECT COUNT(*)::int AS total FROM events ${where}`, baseParams)
					.then((r) => r.rows[0]?.total ?? 0),
		),
	);

	return c.json(result);
});

export default app;
