import type { Pool } from "pg";
import type {
	InteractionsMetricRequest,
	MetricResponse,
} from "@zorgo/universal/schemas";
import type { MetricHandler } from "./types";

export type { MetricHandler };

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
	const result = await pool.query<{ bucket: Date; count: number }>(query, values);
	const points = result.rows.map((row) => ({
		bucket: typeof row.bucket === "string" ? row.bucket : row.bucket.toISOString(),
		value: row.count,
	}));
	return {
		metricId: "system_errors_count",
		meta: {
			startDate: params.startDate,
			endDate: params.endDate,
			groupSize: params.groupSize,
		},
		result: { kind: "timeseries", points },
	};
};
