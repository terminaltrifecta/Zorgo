import type { MetricHandler } from "./types";
import {
	buildBucketKeys,
	deriveSyncVisualState,
	getCheckLabel,
	getPeriodicCheckKeysForDeviceType,
	getSyncCheckKeys,
	getSyncIdleBehavior,
	getSyncPointValue,
	toBucketKey,
} from "./deviceHealthShared";
import type { PosCheckKey } from "@zorgo/universal/posHealthChecks";

export const getDeviceHealthByCheck: MetricHandler = async (params, pool) => {
	const deviceId = params.deviceId?.trim();
	const locationIds = params.locationId?.length ? params.locationId.map(Number) : [];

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

	const deviceType = deviceTypeResult.rows[0]?.device_type_name ?? "pos";
	const periodicCheckKeys = getPeriodicCheckKeysForDeviceType(deviceType);
	const syncCheckKeys = getSyncCheckKeys();
	const bucketKeys = buildBucketKeys(params.startDate, params.endDate, params.groupSize);

	const periodicRows = await pool.query<{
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
			periodicCheckKeys,
		],
	);

	const syncRows = await pool.query<{
		check_key: string;
		bucket: Date;
		result: string | null;
		count: number;
		last_timestamp: Date;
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
				COALESCE(i.properties->'content'->>'result', 'neutral') AS result,
				COUNT(*)::int AS count,
				MAX(i.timestamp) AS last_timestamp
			FROM interactions i
			WHERE i.event_name = 'device_sync_signal'
				AND i.project_id = 'pos'
				AND i.device_id = $4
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
			GROUP BY 1, 2, 3
			ORDER BY 1, 2, MAX(i.timestamp) DESC
		`,
		[
			String(params.franchiseId),
			locationIds,
			params.groupSize,
			deviceId,
			params.startDate,
			params.endDate,
			syncCheckKeys,
		],
	);

	const periodicByCheck = new Map<PosCheckKey, Map<string, number>>();
	for (const key of periodicCheckKeys) periodicByCheck.set(key, new Map());
	for (const row of periodicRows.rows) {
		const key = row.check_key as PosCheckKey;
		periodicByCheck.get(key)?.set(toBucketKey(row.bucket), row.value);
	}

	const syncByCheck = new Map<
		PosCheckKey,
		Map<string, { results: string[]; eventCount: number }>
	>();
	for (const key of syncCheckKeys) syncByCheck.set(key, new Map());
	for (const row of syncRows.rows) {
		const key = row.check_key as PosCheckKey;
		const bucket = toBucketKey(row.bucket);
		const bucketState = syncByCheck.get(key)?.get(bucket) ?? {
			results: [],
			eventCount: 0,
		};
		bucketState.results.push(row.result ?? "neutral");
		bucketState.eventCount += Number(row.count ?? 0);
		syncByCheck.get(key)?.set(bucket, bucketState);
	}

	const periodicSeries = periodicCheckKeys.map((checkKey) => {
		const values = periodicByCheck.get(checkKey) ?? new Map<string, number>();
		return {
			seriesId: checkKey,
			label: getCheckLabel(checkKey),
			meta: {
				checkKey,
				timelineKind: "periodic",
				bucketIdleBehavior: "none",
			},
			points: bucketKeys.map((bucket) => ({
				bucket,
				value: values.get(bucket) ?? 0,
				meta: {
					timelineKind: "periodic",
				},
			})),
		};
	});

	const syncSeries = syncCheckKeys.map((checkKey) => {
		const values = syncByCheck.get(checkKey) ?? new Map<
			string,
			{ results: string[]; eventCount: number }
		>();
		const idleBehavior = getSyncIdleBehavior(checkKey);
		return {
			seriesId: checkKey,
			label: getCheckLabel(checkKey),
			meta: {
				checkKey,
				timelineKind: "sync",
				bucketIdleBehavior: idleBehavior,
			},
			points: bucketKeys.map((bucket) => {
				const bucketState = values.get(bucket);
				const visualState = bucketState
					? deriveSyncVisualState(bucketState.results)
					: "neutral";
				return {
					bucket,
					value: getSyncPointValue(visualState),
					meta: {
						timelineKind: "sync",
						visualState,
						eventCount: bucketState?.eventCount ?? 0,
						bucketIdleBehavior: idleBehavior,
					},
				};
			}),
		};
	});

	return {
		metricId: "device_health_by_check",
		meta: {
			startDate: params.startDate,
			endDate: params.endDate,
			groupSize: params.groupSize,
		},
		result: {
			kind: "multi_timeseries",
			series: [...periodicSeries, ...syncSeries],
		},
	};
};
