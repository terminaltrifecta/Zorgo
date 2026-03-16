import type { Pool } from "pg";
import type {
	InteractionsMetricRequest,
	MetricResponse,
} from "@zorgo/universal/schemas";
import type { MetricHandler } from "./types";

export type { MetricHandler };

export const getSystemErrorsCount: MetricHandler = async (params, pool) => {
	const locationIds =
		params.locationId?.length ?
			params.locationId.map(Number)
		:	null;

	const query = `
		SELECT date_trunc($1::text, i.timestamp) AS bucket, count(*)::int AS count
		FROM interactions i
		JOIN devices d ON d.device_id::text = i.device_id
		JOIN locations l ON l.location_id = d.location_id
		WHERE i.event_name = 'system_error'
		  AND l.franchise_id = $2
		  AND ($3::int[] IS NULL OR cardinality($3::int[]) = 0 OR d.location_id = ANY($3::int[]))
		  AND i.timestamp >= $4::timestamptz
		  AND i.timestamp <= $5::timestamptz
		GROUP BY bucket
		ORDER BY bucket;
	`;
	const values = [
		params.groupSize,
		Number(params.franchiseId),
		locationIds,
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
