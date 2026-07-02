import type { MetricHandler } from "../types";

const statusQuery = `
	SELECT s.status, COALESCE(COUNT(h.device_id), 0)::int AS count
	FROM (VALUES ('healthy'),('degraded'),('unhealthy'),('offline')) AS s(status)
	LEFT JOIN health h USING (status)
	GROUP BY s.status
	ORDER BY s.status
`;

const totalQuery = `SELECT COUNT(*)::int AS total FROM health`;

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
