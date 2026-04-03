import type { Pool } from "pg";
import {
	POS_DEVICE_HEALTH_CHECKS,
	type PosDeviceHealthCheckKey,
} from "@zorgo/universal";
import type { MetricHandler } from "./types";

function checkLabel(key: string | null): string {
	if (!key) return "";
	const def = POS_DEVICE_HEALTH_CHECKS[key as PosDeviceHealthCheckKey];
	return def?.label ?? key;
}

function periodicTitle(
	checkKey: string | null,
	status: string | null,
	failureReason: string | null,
): string {
	const base = checkLabel(checkKey);
	const tail = [status, failureReason].filter(Boolean).join(": ");
	if (base && tail) return `${base} — ${tail}`;
	return base || tail || "Health check";
}

function signalRowTitle(
	signalKey: string | null,
	checkKey: string | null,
	result: string | null,
	failureReason: string | null,
): string {
	const base = checkLabel(checkKey);
	const parts = [base, signalKey, result, failureReason].filter(Boolean);
	return parts.length ? parts.join(" — ") : "Sync signal";
}

const DEVICE_SCOPE_SQL = `
	i.device_id = $3
	AND TRIM(COALESCE(i.franchise_id::text, '')) = TRIM($1::text)
	AND (
		COALESCE(array_length($2::int[], 1), 0) = 0
		OR (
			i.location_id IS NOT NULL
			AND i.location_id ~ '^[0-9]+$'
			AND i.location_id::int = ANY($2::int[])
		)
	)
	AND i.timestamp >= $4::timestamptz
	AND i.timestamp <= $5::timestamptz
`;

function checkKeyForFamily(
	family: "printer_image" | "drawer_open",
): "printer_roundtrip" | "drawer_open" {
	return family === "printer_image" ? "printer_roundtrip" : "drawer_open";
}

export const getDeviceHealthDeviceDetail: MetricHandler = async (params, pool) => {
	const deviceId = params.deviceId?.trim();
	const locationIds = params.locationId?.length
		? params.locationId.map(Number)
		: [];
	const syncFamily = params.syncCommandFamily;
	const periodicKeyFilter = params.periodicCheckKey?.trim();

	const columns = [
		{ key: "row_kind", label: "Kind", dataType: "string" as const },
		{ key: "command_family", label: "Command family", dataType: "string" as const },
		{ key: "timestamp", label: "Time", dataType: "date" as const },
		{ key: "title", label: "Title", dataType: "string" as const },
		{ key: "summary", label: "Summary", dataType: "string" as const },
		{ key: "check_key", label: "Check", dataType: "string" as const },
		{ key: "signal_key", label: "Signal", dataType: "string" as const },
		{ key: "result_or_status", label: "Result / status", dataType: "string" as const },
		{ key: "properties", label: "Properties", dataType: "string" as const },
	];

	const baseValues: unknown[] = [
		String(params.franchiseId),
		locationIds,
		deviceId,
		params.startDate,
		params.endDate,
	];

	if (!deviceId) {
		return {
			metricId: "device_health_device_detail",
			meta: {
				startDate: params.startDate,
				endDate: params.endDate,
				groupSize: params.groupSize,
			},
			result: { kind: "table", columns, rows: [], totalRows: 0 },
		};
	}

	/** Drill-down: all sync signals for one command family, newest first */
	if (syncFamily === "printer_image" || syncFamily === "drawer_open") {
		const ck = checkKeyForFamily(syncFamily);
		const historyLimit = Math.min(Math.max(params.pageSize ?? 80, 1), 200);

		const historyQuery = `
			SELECT
				i.timestamp,
				i.properties->'content'->>'check_key' AS check_key,
				i.properties->'content'->>'signal_key' AS signal_key,
				i.properties->'content'->>'result' AS result,
				i.properties->'content'->>'failure_reason' AS failure_reason,
				i.properties
			FROM interactions i
			WHERE i.event_name = 'device_sync_signal'
				AND ${DEVICE_SCOPE_SQL}
				AND i.properties->'content'->>'check_key' = $6
			ORDER BY i.timestamp DESC
			LIMIT $7
		`;

		const histResult = await pool.query<{
			timestamp: Date;
			check_key: string | null;
			signal_key: string | null;
			result: string | null;
			failure_reason: string | null;
			properties: unknown;
		}>(historyQuery, [...baseValues, ck, historyLimit]);

		const rows: (string | number | boolean | null)[][] = histResult.rows.map(
			(row) => {
				const ts =
					typeof row.timestamp === "string"
						? row.timestamp
						: row.timestamp.toISOString();
				const title = signalRowTitle(
					row.signal_key,
					row.check_key,
					row.result,
					row.failure_reason,
				);
				const summary = [
					row.result && `Result: ${row.result}`,
					row.failure_reason && `Reason: ${row.failure_reason}`,
				]
					.filter(Boolean)
					.join(" · ");
				return [
					"sync_history",
					syncFamily,
					ts,
					title,
					summary,
					row.check_key ?? "",
					row.signal_key ?? "",
					row.result ?? "",
					JSON.stringify(row.properties ?? {}),
				];
			},
		);

		return {
			metricId: "device_health_device_detail",
			meta: {
				startDate: params.startDate,
				endDate: params.endDate,
				groupSize: params.groupSize,
			},
			result: {
				kind: "table",
				columns,
				rows,
				totalRows: rows.length,
			},
		};
	}

	/** Drill-down: periodic health checks for one check_key, newest first */
	if (periodicKeyFilter) {
		const historyLimit = Math.min(Math.max(params.pageSize ?? 80, 1), 200);

		const periodicHistoryQuery = `
			SELECT
				i.timestamp,
				i.properties->'content'->>'check_key' AS check_key,
				i.properties->'content'->>'status' AS status,
				i.properties->'content'->>'failure_reason' AS failure_reason,
				i.properties
			FROM interactions i
			WHERE i.event_name = 'device_health_check'
				AND i.project_id = 'pos'
				AND ${DEVICE_SCOPE_SQL}
				AND i.properties->'content'->>'check_key' = $6
			ORDER BY i.timestamp DESC
			LIMIT $7
		`;

		const phResult = await pool.query<{
			timestamp: Date;
			check_key: string | null;
			status: string | null;
			failure_reason: string | null;
			properties: unknown;
		}>(periodicHistoryQuery, [...baseValues, periodicKeyFilter, historyLimit]);

		const phRows: (string | number | boolean | null)[][] = phResult.rows.map(
			(row) => {
				const ts =
					typeof row.timestamp === "string"
						? row.timestamp
						: row.timestamp.toISOString();
				const title = periodicTitle(
					row.check_key,
					row.status,
					row.failure_reason,
				);
				const summary = [
					row.status && `Status: ${row.status}`,
					row.failure_reason && `Reason: ${row.failure_reason}`,
				]
					.filter(Boolean)
					.join(" · ");
				return [
					"periodic_history",
					"",
					ts,
					title,
					summary,
					row.check_key ?? "",
					"",
					row.status ?? "",
					JSON.stringify(row.properties ?? {}),
				];
			},
		);

		return {
			metricId: "device_health_device_detail",
			meta: {
				startDate: params.startDate,
				endDate: params.endDate,
				groupSize: params.groupSize,
			},
			result: {
				kind: "table",
				columns,
				rows: phRows,
				totalRows: phRows.length,
			},
		};
	}

	const statsQuery = `
		SELECT
			COUNT(*)::int AS cnt,
			MAX(i.timestamp) AS last_ts,
			(array_agg(i.properties ORDER BY i.timestamp DESC))[1] AS last_props
		FROM interactions i
		WHERE i.event_name = 'device_sync_signal'
			AND ${DEVICE_SCOPE_SQL}
			AND i.properties->'content'->>'check_key' = $6
	`;

	async function familySummary(
		family: "printer_image" | "drawer_open",
		checkKey: "printer_roundtrip" | "drawer_open",
		title: string,
		codeRef: string,
	) {
		const r = await pool.query<{
			cnt: number;
			last_ts: Date | null;
			last_props: unknown;
		}>(statsQuery, [...baseValues, checkKey]);

		const row = r.rows[0];
		const cnt = row?.cnt ?? 0;
		const lastTs = row?.last_ts;
		const props = row?.last_props as Record<string, unknown> | null;
		const content = (props?.content as Record<string, unknown> | undefined) ?? {};
		const lastResult =
			typeof content.result === "string" ? content.result : "";
		const lastSignal =
			typeof content.signal_key === "string" ? content.signal_key : "";

		const tsStr =
			lastTs ?
				typeof lastTs === "string"
					? lastTs
					: lastTs.toISOString()
			:	"";

		const summaryParts = [codeRef, `${cnt} event${cnt !== 1 ? "s" : ""} in range`];
		if (lastResult) summaryParts.push(`last: ${lastResult}`);
		if (cnt === 0) summaryParts.length = 0;
		const summary =
			cnt === 0 ?
				`${codeRef} — no events in this period`
			:	summaryParts.join(" · ");

		return [
			"sync_command_summary",
			family,
			tsStr,
			title,
			summary,
			checkKey,
			lastSignal,
			lastResult,
			JSON.stringify(props ?? {}),
		] as (string | number | boolean | null)[];
	}

	const [printerSummary, drawerSummary, periodicResult] = await Promise.all([
		familySummary(
			"printer_image",
			"printer_roundtrip",
			"Image print jobs",
			"sendImageToPrinters",
		),
		familySummary("drawer_open", "drawer_open", "Cash drawer open", "openRegister"),
		pool.query<{
			timestamp: Date;
			check_key: string | null;
			status: string | null;
			failure_reason: string | null;
			properties: unknown;
		}>(
			`
			SELECT DISTINCT ON (i.properties->'content'->>'check_key')
				i.timestamp,
				i.properties->'content'->>'check_key' AS check_key,
				i.properties->'content'->>'status' AS status,
				i.properties->'content'->>'failure_reason' AS failure_reason,
				i.properties
			FROM interactions i
			WHERE i.event_name = 'device_health_check'
				AND i.project_id = 'pos'
				AND ${DEVICE_SCOPE_SQL}
			ORDER BY i.properties->'content'->>'check_key', i.timestamp DESC
		`,
			baseValues,
		),
	]);

	const rows: (string | number | boolean | null)[][] = [
		printerSummary,
		drawerSummary,
	];

	for (const row of periodicResult.rows) {
		const ts =
			typeof row.timestamp === "string"
				? row.timestamp
				: row.timestamp.toISOString();
		const title = periodicTitle(
			row.check_key,
			row.status,
			row.failure_reason,
		);
		const summary = [
			row.status && `Status: ${row.status}`,
			row.failure_reason && `Reason: ${row.failure_reason}`,
		]
			.filter(Boolean)
			.join(" · ");
		rows.push([
			"periodic_latest",
			"",
			ts,
			title,
			summary,
			row.check_key ?? "",
			"",
			row.status ?? "",
			JSON.stringify(row.properties ?? {}),
		]);
	}

	return {
		metricId: "device_health_device_detail",
		meta: {
			startDate: params.startDate,
			endDate: params.endDate,
			groupSize: params.groupSize,
		},
		result: {
			kind: "table",
			columns,
			rows,
			totalRows: rows.length,
		},
	};
};
