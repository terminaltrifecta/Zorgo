import {
	PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE,
	POS_CHECKS,
	type PosCheckKey,
} from "@zorgo/universal/posHealthChecks";
import type { InteractionsMetricRequest } from "@zorgo/universal/schemas";
import type { MetricHandler } from "./types";

type KnownDeviceType = keyof typeof PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE;

function startOfBucketUTC(date: Date, groupSize: InteractionsMetricRequest["groupSize"]): Date {
	const bucket = new Date(date);
	if (groupSize === "month") {
		return new Date(Date.UTC(bucket.getUTCFullYear(), bucket.getUTCMonth(), 1));
	}
	if (groupSize === "week") {
		const start = new Date(
			Date.UTC(
				bucket.getUTCFullYear(),
				bucket.getUTCMonth(),
				bucket.getUTCDate(),
			),
		);
		const day = start.getUTCDay();
		const diffToMonday = (day + 6) % 7;
		start.setUTCDate(start.getUTCDate() - diffToMonday);
		return start;
	}
	if (groupSize === "day") {
		return new Date(
			Date.UTC(
				bucket.getUTCFullYear(),
				bucket.getUTCMonth(),
				bucket.getUTCDate(),
			),
		);
	}
	if (groupSize === "four_hour") {
		const hour = bucket.getUTCHours();
		const alignedHour = hour - (hour % 4);
		return new Date(
			Date.UTC(
				bucket.getUTCFullYear(),
				bucket.getUTCMonth(),
				bucket.getUTCDate(),
				alignedHour,
			),
		);
	}
	return new Date(
		Date.UTC(
			bucket.getUTCFullYear(),
			bucket.getUTCMonth(),
			bucket.getUTCDate(),
			bucket.getUTCHours(),
		),
	);
}

function addBucketUTC(date: Date, groupSize: InteractionsMetricRequest["groupSize"]): Date {
	const next = new Date(date);
	if (groupSize === "month") {
		next.setUTCMonth(next.getUTCMonth() + 1);
		return next;
	}
	if (groupSize === "week") {
		next.setUTCDate(next.getUTCDate() + 7);
		return next;
	}
	if (groupSize === "day") {
		next.setUTCDate(next.getUTCDate() + 1);
		return next;
	}
	if (groupSize === "four_hour") {
		next.setUTCHours(next.getUTCHours() + 4);
		return next;
	}
	next.setUTCHours(next.getUTCHours() + 1);
	return next;
}

function buildBucketKeys(
	startDate: string,
	endDate: string,
	groupSize: InteractionsMetricRequest["groupSize"],
): string[] {
	const start = new Date(startDate);
	const end = new Date(endDate);
	if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
		return [];
	}
	const keys: string[] = [];
	let cursor = startOfBucketUTC(start, groupSize);
	while (cursor <= end) {
		keys.push(cursor.toISOString());
		cursor = addBucketUTC(cursor, groupSize);
	}
	return keys;
}

function normalizeDeviceType(deviceType: string): KnownDeviceType {
	const normalized = deviceType.trim().toLowerCase() as KnownDeviceType;
	return normalized in PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE ? normalized : "pos";
}

export const getDeviceHealthByCheck: MetricHandler = async (params, pool) => {
	const deviceId = params.deviceId?.trim();
	const locationIds = params.locationId?.length
		? params.locationId.map(Number)
		: [];

	if (!deviceId) {
		return {
			metricId: "device_health_by_check",
			meta: {
				startDate: params.startDate,
				endDate: params.endDate,
				groupSize: params.groupSize,
			},
			result: { kind: "multi_timeseries", series: [] },
		};
	}

	const deviceTypeResult = await pool.query<{
		device_type_name: string;
	}>(
		`
			SELECT
				COALESCE(NULLIF(TRIM(LOWER(dt.device_type_name)), ''), 'pos') AS device_type_name
			FROM devices d
			LEFT JOIN device_types dt ON d.device_type = dt.device_type_id
			WHERE d.device_id::text = $1
			LIMIT 1;
		`,
		[deviceId],
	);

	const deviceType = normalizeDeviceType(
		deviceTypeResult.rows[0]?.device_type_name ?? "pos",
	);
	const checkKeys = PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE[deviceType] as readonly PosCheckKey[];

	const rows = await pool.query<{
		check_key: string;
		bucket: Date;
		value: number;
	}>(
		`
			SELECT
				i.properties->'content'->>'check_key' AS check_key,
				CASE
					WHEN $3::text = 'four_hour' THEN
						date_trunc('hour', i.timestamp)
						- ((EXTRACT(hour FROM i.timestamp)::int % 4) * INTERVAL '1 hour')
					ELSE date_trunc($3::text, i.timestamp)
				END AS bucket,
				(COUNT(*) FILTER (WHERE i.properties->'content'->>'status' = 'healthy'))::float
					/ NULLIF(COUNT(*), 0) AS value
			FROM interactions i
			WHERE i.event_name = 'device_health_check'
				AND i.project_id = 'pos'
				AND i.device_id = $4
				AND COALESCE(i.properties->'content'->>'counts_for_liveness', 'false') = 'true'
				AND TRIM(COALESCE(i.franchise_id::text, '')) = TRIM($1::text)
				AND (
					COALESCE(array_length($2::int[], 1), 0) = 0
					OR (
						i.location_id IS NOT NULL
						AND i.location_id ~ '^[0-9]+$'
						AND i.location_id::int = ANY($2::int[])
					)
				)
				AND i.timestamp >= $5::timestamptz
				AND i.timestamp <= $6::timestamptz
				AND i.properties->'content'->>'check_key' = ANY($7::text[])
			GROUP BY 1, 2
			ORDER BY 1, 2
		`,
		[
			String(params.franchiseId),
			locationIds,
			params.groupSize,
			deviceId,
			params.startDate,
			params.endDate,
			checkKeys,
		],
	);

	const bucketKeys = buildBucketKeys(
		params.startDate,
		params.endDate,
		params.groupSize,
	);

	const valuesByCheck = new Map<PosCheckKey, Map<string, number>>();
	for (const key of checkKeys) {
		valuesByCheck.set(key, new Map());
	}
	for (const row of rows.rows) {
		const key = row.check_key as PosCheckKey;
		if (!valuesByCheck.has(key)) continue;
		const bucket = row.bucket instanceof Date ? row.bucket.toISOString() : String(row.bucket);
		valuesByCheck.get(key)!.set(bucket, row.value);
	}

	const series = checkKeys.map((checkKey) => {
		const values = valuesByCheck.get(checkKey)!;
		return {
			seriesId: checkKey,
			label: POS_CHECKS[checkKey].label,
			meta: { checkKey },
			points: bucketKeys.map((bucket) => ({
				bucket,
				value: values.get(bucket) ?? 0,
			})),
		};
	});

	return {
		metricId: "device_health_by_check",
		meta: {
			startDate: params.startDate,
			endDate: params.endDate,
			groupSize: params.groupSize,
		},
		result: { kind: "multi_timeseries", series },
	};
};
