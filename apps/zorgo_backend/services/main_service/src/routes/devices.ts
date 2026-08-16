import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { authorize } from "@zorgo/universal";
import type { AppEnv } from "../middleware/auth";
import { getPool } from "../../lib/db";
import { paginate } from "../../lib/pagination";
import { cached } from "../../lib/cache";

// ponytail: device auth/activation (device-auth.ts) and health reporting (device-health.ts)
// belong here long-term — move them when the surface area justifies consolidation.

type HealthDevice = {
	device_id: number;
	platform: string | null;
	status: string | null;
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
	// ponytail: portal-only, because the dev portal's fleet view is the only
	// caller. Both filter params are optional, so anything less than this returns
	// the whole fleet to any authenticated token. Scope it per franchise when a
	// franchise-side caller actually exists.
	if (!authorize(c.get("auth"), { portal: true }))
		return c.json({ error: "Forbidden" }, 403);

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
						`SELECT d.device_id, h.platform, h.status, h.last_heartbeat_at, h.updated_at,
							        loc.franchise_id AS franchise_id,
							        d.location_id      AS location_id
						 FROM devices d
						 LEFT JOIN health h USING (device_id)
							 LEFT JOIN locations loc ON loc.location_id = d.location_id
						 WHERE ($1::bigint IS NULL OR loc.franchise_id = $1)
						   AND ($2::bigint IS NULL OR d.location_id = $2)
						 ORDER BY
						     CASE h.status
						         WHEN 'unhealthy' THEN 0
						         WHEN 'degraded'  THEN 1
						         WHEN 'offline'   THEN 2
						         WHEN 'healthy'   THEN 3
						         ELSE 4
						     END,
						     h.last_heartbeat_at DESC NULLS LAST
						 LIMIT $3 OFFSET $4`,
						[franchiseId ?? null, locationId ?? null, limit, offset],
					)
					.then((r) => r.rows as HealthDevice[]),
			() =>
				pool
					.query<{ total: number }>(
						`SELECT COUNT(*)::int AS total
						 FROM devices d
						 LEFT JOIN health h USING (device_id)
							 LEFT JOIN locations loc ON loc.location_id = d.location_id
						 WHERE ($1::bigint IS NULL OR loc.franchise_id = $1)
						   AND ($2::bigint IS NULL OR d.location_id = $2)`,
						[franchiseId ?? null, locationId ?? null],
					)
					.then((r) => r.rows[0]?.total ?? 0),
		),
	);

	return c.json(result);
});

export default app;
