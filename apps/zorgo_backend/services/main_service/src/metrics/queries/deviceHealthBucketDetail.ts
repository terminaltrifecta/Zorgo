import type { MetricHandler } from "./types";
import {
	addBucketUTC,
	getCheckLabel,
	getPeriodicCheckKeysForDeviceType,
	toBucketKey,
} from "./deviceHealthShared";

function periodicTitle(
	checkKey: string,
	status: string,
	failureReason: string | null,
): string {
	const base = getCheckLabel(checkKey);
	const tail = [status, failureReason].filter(Boolean).join(": ");
	return tail ? `${base} — ${tail}` : base;
}

function syncTitle(
	checkKey: string,
	signalKey: string,
	result: string,
	failureReason: string | null,
): string {
	const parts = [getCheckLabel(checkKey), signalKey, result, failureReason].filter(Boolean);
	return parts.join(" — ");
}

export const getDeviceHealthBucketDetail: MetricHandler = async (params, pool) => {
	const deviceId = params.deviceId?.trim();
	const bucketStart = params.bucketStart?.trim();
	const locationIds = params.locationId?.length ? params.locationId.map(Number) : [];

	const columns = [
		{ key: "row_kind", label: "Kind", dataType: "string" as const },
		{ key: "bucket", label: "Bucket", dataType: "date" as const },
		{ key: "timestamp", label: "Time", dataType: "date" as const },
		{ key: "check_key", label: "Check", dataType: "string" as const },
		{ key: "signal_key", label: "Signal", dataType: "string" as const },
		{ key: "status_or_result", label: "Status / Result", dataType: "string" as const },
		{ key: "title", label: "Title", dataType: "string" as const },
		{ key: "summary", label: "Summary", dataType: "string" as const },
		{ key: "properties", label: "Properties", dataType: "string" as const },
	];

	if (!deviceId || !bucketStart) {
		return {
			metricId: "device_health_bucket_detail",
			meta: {
				startDate: params.startDate,
				endDate: params.endDate,
				groupSize: params.groupSize,
			},
			result: { kind: "table", columns, rows: [], totalRows: 0 },
		};
	}

	const bucketDate = new Date(bucketStart);
	if (Number.isNaN(bucketDate.getTime())) {
		return {
			metricId: "device_health_bucket_detail",
			meta: {
				startDate: params.startDate,
				endDate: params.endDate,
				groupSize: params.groupSize,
			},
			result: { kind: "table", columns, rows: [], totalRows: 0 },
		};
	}

	const normalizedBucket = toBucketKey(bucketDate);
	const bucketEnd = addBucketUTC(bucketDate, params.groupSize).toISOString();

	const deviceTypeResult = await pool.query<{ device_type_name: string }>(
		`
			SELECT COALESCE(NULLIF(TRIM(LOWER(dt.device_type_name)), ''), 'pos') AS device_type_name
			FROM devices d
			LEFT JOIN device_types dt ON d.device_type = dt.device_type_id
			WHERE d.device_id::text = $1
			LIMIT 1;
		`,
		[deviceId],
	);
	const periodicCheckKeys = getPeriodicCheckKeysForDeviceType(
		deviceTypeResult.rows[0]?.device_type_name ?? "pos",
	);

	const scopeValues = [
		String(params.franchiseId),
		locationIds,
		deviceId,
		normalizedBucket,
		bucketEnd,
	];

	const periodicResult = await pool.query<{
		timestamp: Date;
		check_key: string;
		status: string | null;
		failure_reason: string | null;
		properties: unknown;
	}>(`
		SELECT DISTINCT ON (i.properties->'content'->>'check_key')
			i.timestamp,
			i.properties->'content'->>'check_key' AS check_key,
			i.properties->'content'->>'status' AS status,
			i.properties->'content'->>'failure_reason' AS failure_reason,
			i.properties
		FROM interactions i
		WHERE i.event_name = 'device_health_check'
			AND i.project_id = 'pos'
			AND i.device_id = $3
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
			AND i.timestamp < $5::timestamptz
			AND COALESCE(i.properties->'content'->>'counts_for_liveness', 'false') = 'true'
		ORDER BY i.properties->'content'->>'check_key', i.timestamp DESC
	`, scopeValues);

	const syncResult = await pool.query<{
		timestamp: Date;
		check_key: string | null;
		signal_key: string | null;
		result: string | null;
		failure_reason: string | null;
		properties: unknown;
	}>(`
		SELECT
			i.timestamp,
			i.properties->'content'->>'check_key' AS check_key,
			i.properties->'content'->>'signal_key' AS signal_key,
			i.properties->'content'->>'result' AS result,
			i.properties->'content'->>'failure_reason' AS failure_reason,
			i.properties
		FROM interactions i
		WHERE i.event_name = 'device_sync_signal'
			AND i.project_id = 'pos'
			AND i.device_id = $3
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
			AND i.timestamp < $5::timestamptz
		ORDER BY i.timestamp DESC
	`, scopeValues);

	const periodicByKey = new Map(periodicResult.rows.map((row) => [row.check_key, row]));

	const rows: (string | number | boolean | null)[][] = [];

	const observedPeriodic = periodicResult.rows.length;
	const missedPeriodic = periodicCheckKeys.filter((checkKey) => !periodicByKey.has(checkKey)).length;
	rows.push([
		"bucket_summary",
		normalizedBucket,
		normalizedBucket,
		"",
		"",
		"",
		"Bucket summary",
		`${observedPeriodic} periodic checks observed · ${missedPeriodic} missed · ${syncResult.rows.length} sync events`,
		JSON.stringify({
			bucket_start: normalizedBucket,
			bucket_end: bucketEnd,
			observed_periodic_checks: observedPeriodic,
			missed_periodic_checks: missedPeriodic,
			sync_events: syncResult.rows.length,
		}),
	]);

	for (const checkKey of periodicCheckKeys) {
		const row = periodicByKey.get(checkKey);
		if (!row) {
			rows.push([
				"periodic_check",
				normalizedBucket,
				normalizedBucket,
				checkKey,
				"",
				"missed",
				periodicTitle(checkKey, "missed", "No heartbeat event recorded in this bucket"),
				"Expected heartbeat check was not recorded during this bucket",
				JSON.stringify({
					bucket_start: normalizedBucket,
					bucket_end: bucketEnd,
					missed: true,
				}),
			]);
			continue;
		}

		const ts = row.timestamp instanceof Date ? row.timestamp.toISOString() : String(row.timestamp);
		rows.push([
			"periodic_check",
			normalizedBucket,
			ts,
			checkKey,
			"",
			row.status ?? "",
			periodicTitle(checkKey, row.status ?? "", row.failure_reason),
			[row.status && `Status: ${row.status}`, row.failure_reason && `Reason: ${row.failure_reason}`]
				.filter(Boolean)
				.join(" · "),
			JSON.stringify(row.properties ?? {}),
		]);
	}

	for (const row of syncResult.rows) {
		const ts = row.timestamp instanceof Date ? row.timestamp.toISOString() : String(row.timestamp);
		const checkKey = row.check_key ?? "";
		const signalKey = row.signal_key ?? "";
		const result = row.result ?? "";
		rows.push([
			"sync_event",
			normalizedBucket,
			ts,
			checkKey,
			signalKey,
			result,
			syncTitle(checkKey, signalKey, result, row.failure_reason),
			[result && `Result: ${result}`, row.failure_reason && `Reason: ${row.failure_reason}`]
				.filter(Boolean)
				.join(" · "),
			JSON.stringify(row.properties ?? {}),
		]);
	}

	return {
		metricId: "device_health_bucket_detail",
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
