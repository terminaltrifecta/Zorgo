import type { MetricHandler } from "./types";

export const getSystemErrorsList: MetricHandler = async (params, pool) => {
	const page = params.page ?? 1;
	const pageSize = params.pageSize ?? 50;
	const offset = (page - 1) * pageSize;

	const locationIds = params.locationId?.length
		? params.locationId.map(Number)
		: [];

	const franchiseText = String(params.franchiseId).trim();

	const countQuery = `
		SELECT count(*)::int AS total
		FROM interactions i
		LEFT JOIN devices d ON d.device_id::text = i.device_id
		LEFT JOIN locations l ON l.location_id = d.location_id
		WHERE i.event_name = 'system_error'
		  AND (
		    TRIM(COALESCE(i.franchise_id::text, '')) = $1
		    OR (
		      TRIM(COALESCE(i.franchise_id::text, '')) = ''
		      AND l.franchise_id::text = $1
		    )
		  )
		  AND (
		    COALESCE(array_length($2::int[], 1), 0) = 0
		    OR (
		      i.location_id IS NOT NULL
		      AND i.location_id ~ '^[0-9]+$'
		      AND i.location_id::int = ANY($2::int[])
		    )
		    OR (
		      d.location_id IS NOT NULL
		      AND d.location_id = ANY($2::int[])
		    )
		  )
		  AND i.timestamp >= $3::timestamptz
		  AND i.timestamp <= $4::timestamptz
	`;
	const countValues = [franchiseText, locationIds, params.startDate, params.endDate];
	const countResult = await pool.query<{ total: number }>(countQuery, countValues);
	const totalRows = countResult.rows[0]?.total ?? 0;

	const listQuery = `
		SELECT
			i.timestamp,
			i.project_id,
			i.device_id,
			COALESCE(
				NULLIF(TRIM(i.properties->'content'->>'message'), ''),
				NULLIF(
					TRIM(SPLIT_PART(COALESCE(i.properties->'content'->>'stack_trace', ''), E'\n', 1)),
					''
				),
				'System error'
			) AS message,
			COALESCE((i.properties->'content'->>'critical')::boolean, false) AS critical,
			i.properties
		FROM interactions i
		LEFT JOIN devices d ON d.device_id::text = i.device_id
		LEFT JOIN locations l ON l.location_id = d.location_id
		WHERE i.event_name = 'system_error'
		  AND (
		    TRIM(COALESCE(i.franchise_id::text, '')) = $1
		    OR (
		      TRIM(COALESCE(i.franchise_id::text, '')) = ''
		      AND l.franchise_id::text = $1
		    )
		  )
		  AND (
		    COALESCE(array_length($2::int[], 1), 0) = 0
		    OR (
		      i.location_id IS NOT NULL
		      AND i.location_id ~ '^[0-9]+$'
		      AND i.location_id::int = ANY($2::int[])
		    )
		    OR (
		      d.location_id IS NOT NULL
		      AND d.location_id = ANY($2::int[])
		    )
		  )
		  AND i.timestamp >= $3::timestamptz
		  AND i.timestamp <= $4::timestamptz
		ORDER BY i.timestamp DESC
		LIMIT $5 OFFSET $6
	`;
	const listValues = [
		franchiseText,
		locationIds,
		params.startDate,
		params.endDate,
		pageSize,
		offset,
	];

	const listResult = await pool.query<{
		timestamp: Date;
		project_id: string;
		device_id: string | null;
		message: string | null;
		critical: boolean;
		properties: unknown;
	}>(listQuery, listValues);

	const columns = [
		{ key: "timestamp", label: "Time", dataType: "date" as const },
		{ key: "project_id", label: "Device type", dataType: "string" as const },
		{ key: "device_id", label: "Device ID", dataType: "string" as const },
		{ key: "message", label: "Message", dataType: "string" as const },
		{ key: "critical", label: "Critical", dataType: "string" as const },
		{ key: "properties", label: "Properties", dataType: "string" as const },
	];

	const rows = listResult.rows.map((row) => [
		typeof row.timestamp === "string"
			? row.timestamp
			: row.timestamp.toISOString(),
		row.project_id ?? "",
		row.device_id ?? "",
		row.message ?? "",
		row.critical ? "Yes" : "No",
		JSON.stringify(row.properties ?? {}),
	]);

	return {
		metricId: "system_errors_list",
		meta: {
			startDate: params.startDate,
			endDate: params.endDate,
			groupSize: params.groupSize,
		},
		result: {
			kind: "table",
			columns,
			rows,
			totalRows,
		},
	};
};
