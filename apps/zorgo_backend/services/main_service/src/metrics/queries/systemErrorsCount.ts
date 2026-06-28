import type { MetricHandler } from "./types";

export const getSystemErrorsCount: MetricHandler = async (params, pool) => {
	const locationIds = params.locationId?.length
		? params.locationId.map(Number)
		: [];

	const franchiseText = String(params.franchiseId).trim();

	const query = `
		SELECT date_trunc($1::text, i.timestamp) AS bucket, count(*)::int AS count
		FROM interactions i
		LEFT JOIN devices d ON d.device_id::text = i.device_id
		LEFT JOIN locations l ON l.location_id = d.location_id
		WHERE i.event_name = 'system_error'
		  AND (
		    TRIM(COALESCE(i.franchise_id::text, '')) = $2
		    OR (
		      TRIM(COALESCE(i.franchise_id::text, '')) = ''
		      AND l.franchise_id::text = $2
		    )
		  )
		  AND (
		    COALESCE(array_length($3::int[], 1), 0) = 0
		    OR (
		      i.location_id IS NOT NULL
		      AND i.location_id ~ '^[0-9]+$'
		      AND i.location_id::int = ANY($3::int[])
		    )
		    OR (
		      d.location_id IS NOT NULL
		      AND d.location_id = ANY($3::int[])
		    )
		  )
		  AND i.timestamp >= $4::timestamptz
		  AND i.timestamp <= $5::timestamptz
		GROUP BY bucket
		ORDER BY bucket;
	`;
	const values = [
		params.groupSize,
		franchiseText,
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
