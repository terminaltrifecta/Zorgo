import type { Pool } from "pg";
import type {
	InteractionsMetricRequest,
	MetricResponse,
} from "@zorgo/universal/schemas";
import type { MetricHandler } from "./types";

function toBucketKey(bucket: Date | string): string {
	return typeof bucket === "string" ? bucket : bucket.toISOString();
}

export const getDeviceHealth: MetricHandler = async (params, pool) => {
	const locationIds = params.locationId?.length
		? params.locationId.map(String)
		: null;

	const query = `
		WITH locs AS (
			SELECT location_id FROM locations
			WHERE franchise_id = $1
			AND ($2::int[] IS NULL OR cardinality($2::int[]) = 0 OR location_id = ANY($2::int[]))
		),
		devs AS (
			SELECT d.device_id, d.location_id, d.device_name, dt.device_type_name
			FROM devices d
			JOIN device_types dt ON d.device_type = dt.device_type_id
			WHERE d.location_id IN (SELECT location_id FROM locs)
			AND LOWER(TRIM(dt.device_type_name)) IN ('pos', 'kiosk')
			AND (d.active = true OR d.active IS NULL)
		)
		SELECT
			d.device_id,
			d.device_name,
			d.device_type_name,
			date_trunc($3::text, dh.created_at) AS bucket,
			(COUNT(*) FILTER (WHERE dh.status = 'online'))::float / NULLIF(COUNT(*), 0) AS value,
			COUNT(*)::int AS total_count,
			COUNT(*) FILTER (WHERE dh.status = 'online')::int AS online_count,
			array_agg(DISTINCT dh.failure_reason) FILTER (WHERE dh.failure_reason IS NOT NULL) AS failure_reasons
		FROM devs d
		JOIN device_health dh ON dh.device_id = d.device_id AND dh.location_id = d.location_id
		WHERE dh.created_at >= $4::timestamptz AND dh.created_at <= $5::timestamptz
		GROUP BY d.device_id, d.device_name, d.device_type_name, date_trunc($3::text, dh.created_at)
		ORDER BY d.device_id, bucket;
	`;

	const values = [
		Number(params.franchiseId),
		locationIds ? locationIds.map(Number) : null,
		params.groupSize,
		params.startDate,
		params.endDate,
	];

	const result = await pool.query<{
		device_id: number;
		device_name: string | null;
		device_type_name: string;
		bucket: Date;
		value: number;
		total_count: number;
		online_count: number;
		failure_reasons: string[] | null;
	}>(query, values);

	// Collect all unique buckets and group by device (points + bucketBreakdown)
	const allBucketSet = new Set<string>();
	type DeviceData = {
		device_name: string | null;
		device_type_name: string;
		points: Map<string, number>;
		bucketBreakdown: Map<string, { total: number; online: number; failureReasons: string[] }>;
	};
	const byDevice = new Map<number, DeviceData>();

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
		([deviceId, { device_name, device_type_name, points, bucketBreakdown }]) => {
			const pointsList = allBuckets.map((bucket) => ({
				bucket,
				value: points.get(bucket) ?? 0,
			}));
			const label =
				device_name?.trim() ||
				`${device_type_name.charAt(0).toUpperCase() + device_type_name.slice(1)} ${deviceId}`;
			const bucketBreakdownObj: Record<string, { total: number; online: number; failureReasons: string[] }> = {};
			for (const [key, val] of bucketBreakdown) {
				bucketBreakdownObj[key] = val;
			}
			return {
				seriesId: String(deviceId),
				label,
				meta: { deviceType: device_type_name, deviceId, bucketBreakdown: bucketBreakdownObj },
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
