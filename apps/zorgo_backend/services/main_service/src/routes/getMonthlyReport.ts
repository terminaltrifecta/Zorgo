import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { getPool } from "../../lib/db";
import { MonthlyReportReturnSchema } from "@zorgo/universal";
import { authorizeLocation } from "../../lib/locations";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const QuerySchema = z.object({
	locationId: z.coerce.number().int().positive(),
	startDate: z.string(),
	endDate: z.string(),
});

app.get("/", zValidator("query", QuerySchema), async (c) => {
	const { locationId, startDate, endDate } = c.req.valid("query");

	if (!(await authorizeLocation(c.get("auth"), locationId)))
		return c.json({ error: "Forbidden" }, 403);

	const pool = getPool();

	const { rows } = await pool.query<{
		sales_count: string;
		gross_revenue: string;
		total_revenue: string;
		total_refunds: string;
		total_discounts: string;
		total_tips: string;
		net_revenue: string;
	}>(
		`
		SELECT
		  COUNT(DISTINCT o.order_id)::text                          AS sales_count,
		  COALESCE(SUM(c.total), 0)::text                          AS gross_revenue,
		  COALESCE(SUM(c.total - COALESCE(c.discount, 0) - COALESCE(c.tax, 0) - COALESCE(c.service_fee, 0) + COALESCE(c.tip, 0)), 0)::text
		                                                            AS total_revenue,
		  COALESCE(SUM(COALESCE(c.refund_amount, 0)), 0)::text     AS total_refunds,
		  COALESCE(SUM(COALESCE(c.discount, 0)), 0)::text          AS total_discounts,
		  COALESCE(SUM(COALESCE(c.tip, 0)), 0)::text               AS total_tips,
		  COALESCE(SUM(c.total - COALESCE(c.discount, 0) - COALESCE(c.tax, 0) - COALESCE(c.service_fee, 0) + COALESCE(c.tip, 0) - COALESCE(c.refund_amount, 0)), 0)::text
		                                                            AS net_revenue
		FROM orders o
		JOIN charges c ON c.order_id = o.order_id
		WHERE o.location_id = $1
		  AND o.time_placed >= $2::timestamptz
		  AND o.time_placed < $3::timestamptz
		`,
		[locationId, startDate, endDate],
	);

	const row = rows[0];
	const result = MonthlyReportReturnSchema.parse({
		salesCount: parseInt(row.sales_count),
		grossRevenue: parseInt(row.gross_revenue),
		totalRevenue: parseInt(row.total_revenue),
		totalRefunds: parseInt(row.total_refunds),
		totalDiscounts: parseInt(row.total_discounts),
		totalTips: parseInt(row.total_tips),
		netRevenue: parseInt(row.net_revenue),
	});

	return c.json(result);
});

export default app;
