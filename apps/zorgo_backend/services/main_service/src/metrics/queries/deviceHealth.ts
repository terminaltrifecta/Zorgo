import type { Pool } from "pg";
import type { InteractionsMetricRequest } from "@zorgo/universal/schemas";
import { LIVENESS_CHECKS_PER_HEARTBEAT_BY_DEVICE_TYPE } from "@zorgo/universal/posHealthChecks";
import { HEARTBEAT_INTERVAL_MS } from "@zorgo/universal/deviceHealth";
import type { MetricHandler } from "./types";

type KnownDeviceType = keyof typeof LIVENESS_CHECKS_PER_HEARTBEAT_BY_DEVICE_TYPE;

function expectedChecksPerHeartbeat(deviceTypeName: string): number {
	const normalized = deviceTypeName.trim().toLowerCase() as KnownDeviceType;
	return (
		LIVENESS_CHECKS_PER_HEARTBEAT_BY_DEVICE_TYPE[normalized] ??
		LIVENESS_CHECKS_PER_HEARTBEAT_BY_DEVICE_TYPE.pos
	);
}

function toBucketKey(bucket: Date | string): string {
	return typeof bucket === "string" ? bucket : bucket.toISOString();
}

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

function getExpectedChecksForBucket(
	bucketKey: string,
	startDate: string,
	endDate: string,
	groupSize: InteractionsMetricRequest["groupSize"],
	expectedPerHeartbeat: number,
): number {
	const bucketStart = new Date(bucketKey);
	const bucketEnd = addBucketUTC(bucketStart, groupSize);
	const rangeStart = new Date(startDate);
	const rangeEnd = new Date(endDate);
	const effectiveStart = Math.max(bucketStart.getTime(), rangeStart.getTime());
	const effectiveEnd = Math.min(bucketEnd.getTime(), rangeEnd.getTime());
	const durationMs = Math.max(0, effectiveEnd - effectiveStart);

	if (durationMs <= 0) {
		return 0;
	}

	return Math.ceil(durationMs / HEARTBEAT_INTERVAL_MS) * expectedPerHeartbeat;
}

export const getDeviceHealth: MetricHandler = async (params, pool) => {
	const locationIds = params.locationId?.length
		? params.locationId.map(Number)
		: [];

	const query = `
		WITH per_device_bucket AS (
			SELECT
				i.device_id::text AS device_id,
				CASE
					WHEN $3::text = 'four_hour' THEN
						date_trunc('hour', i.timestamp)
						- ((EXTRACT(hour FROM i.timestamp)::int % 4) * INTERVAL '1 hour')
					ELSE date_trunc($3::text, i.timestamp)
				END AS bucket,
				(COUNT(*) FILTER (WHERE i.properties->'content'->>'status' = 'healthy'))::float
					/ NULLIF(COUNT(*), 0) AS value,
				COUNT(*)::int AS total_count,
				COUNT(*) FILTER (WHERE i.properties->'content'->>'status' = 'healthy')::int AS online_count,
				array_agg(DISTINCT i.properties->'content'->>'failure_reason')
					FILTER (WHERE i.properties->'content'->>'failure_reason' IS NOT NULL) AS failure_reasons
			FROM interactions i
			WHERE i.event_name = 'device_health_check'
				AND i.project_id = 'pos'
				AND i.device_id IS NOT NULL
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
				AND i.timestamp >= $4::timestamptz
				AND i.timestamp <= $5::timestamptz
			GROUP BY 1, 2
		),
		enriched AS (
			SELECT
				p.device_id,
				MAX(d.device_name) AS device_name,
				MAX(d.last_seen) AS last_seen,
				COALESCE(
					NULLIF(TRIM(MAX(LOWER(dt.device_type_name))), ''),
					'pos'
				) AS device_type_name,
				p.bucket,
				p.value,
				p.total_count,
				p.online_count,
				p.failure_reasons
			FROM per_device_bucket p
			LEFT JOIN devices d ON d.device_id::text = p.device_id
			LEFT JOIN device_types dt ON d.device_type = dt.device_type_id
			GROUP BY p.device_id, p.bucket, p.value, p.total_count, p.online_count, p.failure_reasons
		)
		SELECT * FROM enriched
		ORDER BY device_id, bucket;
	`;

	const values = [
		String(params.franchiseId),
		locationIds,
		params.groupSize,
		params.startDate,
		params.endDate,
	];

	const result = await pool.query<{
		device_id: string;
		device_name: string | null;
		last_seen: string | null;
		device_type_name: string;
		bucket: Date;
		value: number;
		total_count: number;
		online_count: number;
		failure_reasons: string[] | null;
	}>(query, values);

	const allBucketSet = new Set<string>();
	type DeviceData = {
		device_name: string | null;
		last_seen: string | null;
		device_type_name: string;
		points: Map<string, number>;
		bucketBreakdown: Map<
			string,
			{
				total: number;
				online: number;
				failureReasons: string[];
				observedChecks: number;
				expectedChecks: number;
				missedChecks: number;
				isUnresponsive: boolean;
			}
		>;
	};
	const byDevice = new Map<string, DeviceData>();

	for (const row of result.rows) {
		const bucketKey = toBucketKey(row.bucket);
		allBucketSet.add(bucketKey);
		if (!byDevice.has(row.device_id)) {
			byDevice.set(row.device_id, {
				device_name: row.device_name,
				last_seen: row.last_seen,
				device_type_name: row.device_type_name,
				points: new Map(),
				bucketBreakdown: new Map(),
			});
		}
		const dev = byDevice.get(row.device_id)!;
		dev.points.set(bucketKey, row.value);
		dev.bucketBreakdown.set(bucketKey, {
			total: row.total_count,
			online: row.online_count,
			failureReasons: row.failure_reasons ?? [],
			observedChecks: row.total_count,
			expectedChecks: 0,
			missedChecks: 0,
			isUnresponsive: false,
		});
	}

	const allBuckets = buildBucketKeys(
		params.startDate,
		params.endDate,
		params.groupSize,
	);
	const fallbackBuckets = Array.from(allBucketSet).sort();
	const bucketKeys = allBuckets.length > 0 ? allBuckets : fallbackBuckets;

	const series = Array.from(byDevice.entries()).map(
		([
			deviceId,
			{ device_name, last_seen, device_type_name, points, bucketBreakdown },
		]) => {
			const expectedPerHeartbeat = expectedChecksPerHeartbeat(device_type_name);
			const pointsList = bucketKeys.map((bucket) => ({
				bucket,
				value: points.get(bucket) ?? 0,
			}));
			const label =
				device_name?.trim() ||
				`${device_type_name.charAt(0).toUpperCase() + device_type_name.slice(1)} ${deviceId}`;
			const bucketBreakdownObj: Record<
				string,
				{
					total: number;
					online: number;
					failureReasons: string[];
					observedChecks: number;
					expectedChecks: number;
					missedChecks: number;
					isUnresponsive: boolean;
				}
			> = {};
			for (const key of bucketKeys) {
				const val = bucketBreakdown.get(key);
				const observedChecks = val?.total ?? 0;
				const expectedChecks = getExpectedChecksForBucket(
					key,
					params.startDate,
					params.endDate,
					params.groupSize,
					expectedPerHeartbeat,
				);
				const missedChecks = Math.max(0, expectedChecks - observedChecks);
				bucketBreakdownObj[key] = {
					total: observedChecks,
					online: val?.online ?? 0,
					failureReasons: val?.failureReasons ?? [],
					observedChecks,
					expectedChecks,
					missedChecks,
					isUnresponsive: missedChecks > 0,
				};
			}
			return {
				seriesId: deviceId,
				label,
				meta: {
					deviceType: device_type_name,
					deviceId,
					lastSeen: last_seen,
					bucketBreakdown: bucketBreakdownObj,
				},
				points: pointsList,
			};
		},
	);

	return {
		metricId: "device_health",
		meta: {
			startDate: params.startDate,
			endDate: params.endDate,
			groupSize: params.groupSize,
		},
		result: { kind: "multi_timeseries", series },
	};
};
