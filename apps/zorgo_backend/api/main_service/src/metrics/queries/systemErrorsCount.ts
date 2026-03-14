import type { Pool } from "pg";
import type { InteractionsMetricRequest } from "@zorgo/universal/schemas";

export type MetricHandler = (
	params: InteractionsMetricRequest,
	pool: Pool,
) => Promise<unknown>;

export const getSystemErrorsCount: MetricHandler = async (params, pool) => {
	const query = `
		SELECT date_trunc($1::text, timestamp) AS bucket, count(*)::int AS count
		FROM interactions
		WHERE event_name = 'system_error'
		  AND project_id = $2
		  AND timestamp >= $3::timestamptz
		  AND timestamp <= $4::timestamptz
		GROUP BY bucket
		ORDER BY bucket;
	`;
	const values = [
		params.groupSize,
		String(params.franchiseId),
		params.startDate,
		params.endDate,
	];
	const result = await pool.query(query, values);
	return result.rows;
};
