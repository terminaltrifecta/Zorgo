import type { MetricHandler } from "../types";

export const getEventList: MetricHandler = async (params, pool) => {
	const locIds = params.locationId?.length ? params.locationId.map(Number) : null;
	const deviceId = params.deviceId ? Number(params.deviceId) : null;
	const severities = params.eventFilters?.severity ?? null;
	const sources = params.eventFilters?.source ?? null;
	const eventName = params.eventFilters?.eventName ?? null;
	const requestId = params.eventFilters?.requestId ?? null;
	const offset = (params.page - 1) * params.pageSize;

	const where = `
		WHERE created_at BETWEEN $1 AND $2
		  AND ($3::bigint IS NULL OR franchise_id = $3)
		  AND ($4::bigint[] IS NULL OR location_id = ANY($4))
		  AND ($5::bigint IS NULL OR device_id = $5)
		  AND ($6::text[] IS NULL OR severity = ANY($6))
		  AND ($7::text[] IS NULL OR source = ANY($7))
		  AND ($8::text IS NULL OR event_name = $8)
		  AND ($9::uuid IS NULL OR request_id = $9)
	`;
	const baseParams = [
		params.startDate, params.endDate,
		params.franchiseId, locIds, deviceId,
		severities, sources, eventName, requestId,
	];

	const [rows, count] = await Promise.all([
		pool.query(
			`SELECT id, created_at, severity, event_name, source, device_id,
			        session_id, request_id, franchise_id, location_id, user_id,
			        payload, stack_trace
			 FROM events ${where}
			 ORDER BY created_at DESC
			 LIMIT $10 OFFSET $11`,
			[...baseParams, params.pageSize, offset],
		),
		pool.query<{ total: number }>(
			`SELECT COUNT(*)::int AS total FROM events ${where}`,
			baseParams,
		),
	]);

	return {
		metricId: "event_list",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "table",
			columns: [
				{ key: "id",           label: "ID",           dataType: "integer" },
				{ key: "created_at",   label: "Time",         dataType: "time" },
				{ key: "severity",     label: "Severity",     dataType: "string" },
				{ key: "event_name",   label: "Event",        dataType: "string" },
				{ key: "source",       label: "Source",       dataType: "string" },
				{ key: "device_id",    label: "Device",       dataType: "integer" },
				{ key: "session_id",   label: "Session",      dataType: "string" },
				{ key: "request_id",   label: "Request",      dataType: "string" },
				{ key: "franchise_id", label: "Franchise",    dataType: "integer" },
				{ key: "location_id",  label: "Location",     dataType: "integer" },
				{ key: "user_id",      label: "User",         dataType: "string" },
				{ key: "payload",      label: "Payload",      dataType: "string" },
				{ key: "stack_trace",  label: "Stack Trace",  dataType: "string" },
			],
			rows: rows.rows.map((r) => [
				r.id, r.created_at, r.severity, r.event_name, r.source,
				r.device_id, r.session_id, r.request_id, r.franchise_id,
				r.location_id, r.user_id, JSON.stringify(r.payload), r.stack_trace,
			]),
			totalRows: count.rows[0]?.total ?? 0,
		},
	};
};
