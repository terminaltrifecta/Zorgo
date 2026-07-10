import type { MetricHandler } from "../types";

const statusQuery = `
	WITH device_status AS (
		SELECT d.device_id, COALESCE(h.status, 'no_data') AS status
		FROM devices d
		LEFT JOIN health h USING (device_id)
	)
	SELECT b.status, COALESCE(COUNT(ds.device_id), 0)::int AS count
	FROM (VALUES ('healthy'),('degraded'),('unhealthy'),('offline'),('no_data')) AS b(status)
	LEFT JOIN device_status ds ON ds.status = b.status
	GROUP BY b.status
	ORDER BY b.status
`;

const totalQuery = `SELECT COUNT(*)::int AS total FROM devices`;

export const getFleetHealth: MetricHandler = async (params, pool) => {
	const [statusResult, totalResult] = await Promise.all([
		pool.query<{ status: string; count: number }>(statusQuery),
		pool.query<{ total: number }>(totalQuery),
	]);

	const rows = statusResult.rows.map((r) => [r.status, r.count]);

	return {
		metricId: "fleet_health",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "table",
			columns: [
				{ key: "status", label: "Status", dataType: "string" },
				{ key: "count", label: "Count", dataType: "integer" },
			],
			rows,
			totalRows: totalResult.rows[0]?.total ?? 0,
		},
	};
};
