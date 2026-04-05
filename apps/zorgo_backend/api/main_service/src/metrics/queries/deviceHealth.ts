import type { Pool } from "pg";
import type { InteractionsMetricRequest } from "@zorgo/universal/schemas";
import type { MetricHandler } from "./types";

function toBucketKey(bucket: Date | string): string {
	return typeof bucket === "string" ? bucket : bucket.toISOString();
}

export const getDeviceHealth: MetricHandler = async (params, pool) => {
	const locationIds = params.locationId?.length
		? params.locationId.map(Number)
		: [];

	const query = `
		WITH per_device_bucket AS (
			SELECT
				i.device_id::text AS device_id,
				date_trunc($3::text, i.timestamp) AS bucket,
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
			GROUP BY i.device_id, date_trunc($3::text, i.timestamp)
		),
		enriched AS (
			SELECT
				p.device_id,
				MAX(d.device_name) AS device_name,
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
		device_type_name: string;
		points: Map<string, number>;
		bucketBreakdown: Map<
			string,
			{ total: number; online: number; failureReasons: string[] }
		>;
	};
	const byDevice = new Map<string, DeviceData>();

	for (const row of result.rows) {
		const bucketKey = toBucketKey(row.bucket);
		allBucketSet.add(bucketKey);
		if (!byDevice.has(row.device_id)) {
			byDevice.set(row.device_id, {
				device_name: row.device_name,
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
		});
	}

	const allBuckets = Array.from(allBucketSet).sort();

	const series = Array.from(byDevice.entries()).map(
		([
			deviceId,
			{ device_name, device_type_name, points, bucketBreakdown },
		]) => {
			const pointsList = allBuckets.map((bucket) => ({
				bucket,
				value: points.get(bucket) ?? 0,
			}));
			const label =
				device_name?.trim() ||
				`${device_type_name.charAt(0).toUpperCase() + device_type_name.slice(1)} ${deviceId}`;
			const bucketBreakdownObj: Record<
				string,
				{ total: number; online: number; failureReasons: string[] }
			> = {};
			for (const [key, val] of bucketBreakdown) {
				bucketBreakdownObj[key] = val;
			}
			return {
				seriesId: deviceId,
				label,
				meta: {
					deviceType: device_type_name,
					deviceId,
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
