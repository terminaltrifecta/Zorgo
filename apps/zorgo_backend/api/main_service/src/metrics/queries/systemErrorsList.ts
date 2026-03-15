import type { Pool } from "pg";
import type {
	InteractionsMetricRequest,
	MetricResponse,
} from "@zorgo/universal/schemas";
import type { MetricHandler } from "./types";

export const getSystemErrorsList: MetricHandler = async (params, pool) => {
	const page = params.page ?? 1;
	const pageSize = params.pageSize ?? 50;
	const offset = (page - 1) * pageSize;

	const countQuery = `
		SELECT count(*)::int AS total
		FROM interactions
		WHERE event_name = 'system_error'
		  AND project_id = $1
		  AND timestamp >= $2::timestamptz
		  AND timestamp <= $3::timestamptz
	`;
	const countValues = [
		String(params.franchiseId),
		params.startDate,
		params.endDate,
	];
	const countResult = await pool.query<{ total: number }>(countQuery, countValues);
	const totalRows = countResult.rows[0]?.total ?? 0;

	const listQuery = `
		SELECT
			timestamp,
			project_id,
			device_id,
			properties->'content'->>'message' AS message,
			COALESCE((properties->'content'->>'critical')::boolean, false) AS critical,
			properties
		FROM interactions
		WHERE event_name = 'system_error'
		  AND project_id = $1
		  AND timestamp >= $2::timestamptz
		  AND timestamp <= $3::timestamptz
		ORDER BY timestamp DESC
		LIMIT $4 OFFSET $5
	`;
	const listValues = [
		String(params.franchiseId),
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
