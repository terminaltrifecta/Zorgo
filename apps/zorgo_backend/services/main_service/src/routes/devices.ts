import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import type { AppEnv } from "../middleware/auth";
import { getPool } from "../../lib/db";
import { paginate } from "../../lib/pagination";
import { cached } from "../../lib/cache";

// ponytail: device auth/activation (device-auth.ts) and health reporting (device-health.ts)
// belong here long-term — move them when the surface area justifies consolidation.

type HealthDevice = {
	device_id: number;
	platform: string;
	status: string;
	last_heartbeat_at: string | null;
	updated_at: string | null;
	franchise_id: number | null;
	location_id: number | null;
};

const QuerySchema = z.object({
	page:        z.coerce.number().int().min(1).default(1),
	pageSize:    z.coerce.number().int().min(1).max(500).default(50),
	franchiseId: z.coerce.number().int().optional(),
	locationId:  z.coerce.number().int().optional(),
});

const app = new Hono<AppEnv>();

app.get("/", zValidator("query", QuerySchema), async (c) => {
	const { page, pageSize, franchiseId, locationId } = c.req.valid("query");
	const pool = getPool();

	const cacheKeyStr = `devices:p${page}:${pageSize}:f${franchiseId ?? ""}:l${locationId ?? ""}`;

	const result = await cached(cacheKeyStr, 15, () =>
		paginate<HealthDevice>(
			page,
			pageSize,
			(limit, offset) =>
				pool
					.query(
						`SELECT device_id, platform, status, last_heartbeat_at, updated_at, franchise_id, location_id
						 FROM health
						 WHERE ($1::bigint IS NULL OR franchise_id = $1)
						   AND ($2::bigint IS NULL OR location_id  = $2)
						 ORDER BY
						     CASE status
						         WHEN 'unhealthy' THEN 0
						         WHEN 'degraded'  THEN 1
						         WHEN 'offline'   THEN 2
						         ELSE 3
						     END,
						     last_heartbeat_at DESC NULLS LAST
						 LIMIT $3 OFFSET $4`,
						[franchiseId ?? null, locationId ?? null, limit, offset],
					)
					.then((r) => r.rows as HealthDevice[]),
			() =>
				pool
					.query<{ total: number }>(
						`SELECT COUNT(*)::int AS total FROM health
						 WHERE ($1::bigint IS NULL OR franchise_id = $1)
						   AND ($2::bigint IS NULL OR location_id  = $2)`,
						[franchiseId ?? null, locationId ?? null],
					)
					.then((r) => r.rows[0]?.total ?? 0),
		),
	);

	return c.json(result);
});

export default app;
