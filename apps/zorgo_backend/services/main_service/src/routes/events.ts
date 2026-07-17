import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { Queue } from "bullmq";
import { SourceSchema } from "@zorgo";
import type { EventRow } from "@zorgo";
import type { AppEnv, AuthContext } from "../middleware/auth";
import { getPool } from "../../lib/db";
import type { PagedResult } from "../../lib/pagination";
import { cached } from "../../lib/cache";

const connection = { url: process.env.REDIS_URL! };
export const eventsQueue = new Queue("events", {
	connection,
	defaultJobOptions: {
		removeOnComplete: { age: 3600 },
		removeOnFail: { age: 86400 },
	},
});

function validateSource(auth: AuthContext, source: z.infer<typeof SourceSchema>): boolean {
	// ponytail: expand when zorgo_site/developer_dashboard become distinct auth types
	if (auth.type === "device")    return auth.platform === source;
	if (auth.type === "site")      return source === "restaurant_site";
	if (auth.type === "dashboard") return source === "zorgo_site" || source === "developer_dashboard";
	return false;
}

const IngestSchema = z.object({
	source:       SourceSchema,
	severity:     z.enum(["debug", "info", "warn", "error"]),
	event_name:   z.string().min(1),
	payload:      z.record(z.string(), z.unknown()),
	stack_trace:  z.string().nullish(),
	session_id:   z.string().nullish(),
	request_id:   z.string().nullish(),
	// Caller declares intended scope; validated against auth permissions below.
	location_id:  z.number().int().positive().nullish(),
	franchise_id: z.number().int().positive().nullish(),
	anonymous_id: z.string().nullish(),
	customer_id:  z.number().int().positive().nullish(),
});

const app = new Hono<AppEnv>();

app.post("/", zValidator("json", IngestSchema), async (c) => {
	const body = c.req.valid("json");
	const auth = c.get("auth");

	if (!auth) return c.json({ error: "Unauthorized" }, 401);
	if (!validateSource(auth, body.source)) return c.json({ error: "Source does not match auth context" }, 403);

	if (body.location_id != null && !auth.locationIds.includes(body.location_id)) {
		return c.json({ error: "Not authorized to write to this location" }, 403);
	}
	if (body.franchise_id != null && !auth.franchiseIds.includes(body.franchise_id)) {
		return c.json({ error: "Not authorized to write to this franchise" }, 403);
	}

	await eventsQueue.add("event", {
		...body,
		device_id:    auth.deviceId    ?? null,
		location_id:  body.location_id  ?? null,
		franchise_id: body.franchise_id ?? null,
		user_id:      auth.userId       ?? null,
		// Lift the order correlation key from payload — the one per-event column.
		order_id:     (body.payload.orderId as number | undefined) ?? null,
	});

	return c.json({ ok: true });
});

const QuerySchema = z.object({
	deviceId:    z.number().int().positive().optional(),
	franchiseId: z.number().int().positive().optional(),
	startDate:   z.iso.datetime(),
	endDate:     z.iso.datetime(),
	severity:    z.array(z.enum(["debug", "info", "warn", "error"])).optional(),
	source:      z.array(SourceSchema).optional(),
	service:     z.array(z.string()).optional(),
	eventName:   z.string().optional(),
	requestId:   z.string().uuid().optional(),
	orderId:     z.number().int().positive().optional(),
	page:        z.number().int().min(1).default(1),
	pageSize:    z.number().int().min(1).max(200).default(50),
});

app.post("/query", zValidator("json", QuerySchema), async (c) => {
	const q    = c.req.valid("json");
	const pool = getPool();

	const deviceId    = q.deviceId    ?? null;
	const sources     = q.source   ?? null;
	// ponytail: skip franchise filter when deviceId is set (device already uniquely scopes the query),
	// or when backend is a requested source (backend events have franchise_id = null)
	const franchiseId = deviceId != null || sources?.includes("backend") ? null : (q.franchiseId ?? null);
	const severities  = q.severity ?? null;
	const services    = q.service  ?? null;
	const eventName   = q.eventName ?? null;
	const requestId   = q.requestId ?? null;
	const orderId     = q.orderId   ?? null;

	const where = `
		WHERE created_at BETWEEN $1 AND $2
		  AND ($3::bigint IS NULL OR franchise_id = $3)
		  AND ($4::bigint IS NULL OR device_id    = $4)
		  AND ($5::text[] IS NULL OR severity     = ANY($5))
		  AND ($6::text[] IS NULL OR source       = ANY($6))
		  AND ($7::text   IS NULL OR event_name   = $7)
		  AND ($8::uuid   IS NULL OR request_id   = $8)
		  AND ($9::text[] IS NULL OR service      = ANY($9))
		  AND ($10::bigint IS NULL OR order_id    = $10)
	`;
	const baseParams = [q.startDate, q.endDate, franchiseId, deviceId, severities, sources, eventName, requestId, services, orderId];
	const offset     = (q.page - 1) * q.pageSize;
	const cacheKey   = `events:query:${JSON.stringify(baseParams)}:p${q.page}:${q.pageSize}`;

	// No COUNT(*): every consumer fetches a single page and reads only `rows` — a full-table
	// count on a growing events table was the bulk of the query cost. ORDER BY created_at DESC
	// is served by the events_created_at_idx index.
	const result = await cached<PagedResult<EventRow>>(cacheKey, 30, async () => {
		const rows = await pool
			.query(
				`SELECT id, created_at, severity, event_name, source, service, device_id,
				        session_id, request_id, franchise_id, location_id, user_id,
				        anonymous_id, customer_id, order_id, payload, stack_trace
				 FROM events ${where}
				 ORDER BY created_at DESC
				 LIMIT $11 OFFSET $12`,
				[...baseParams, q.pageSize, offset],
			)
			.then((r) => r.rows as EventRow[]);
		return { rows, total: rows.length, page: q.page, pageSize: q.pageSize };
	});

	return c.json(result);
});

export default app;
