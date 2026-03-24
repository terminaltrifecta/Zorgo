import type { Pool } from "pg";
import type { InteractionsMetricRequest, MetricMultiTimeseriesSeries, MetricTableColumn } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { timeseriesParams, websiteWhereClause } from "./shared";

export const getNewVsReturning: MetricHandler = async (params, pool) => {
	const query = `
		WITH all_first_seen AS (
			SELECT anonymous_id, MIN(timestamp) AS first_seen
			FROM interactions
			WHERE event_name = 'session_start'
			  AND franchise_id = $2
			  AND anonymous_id IS NOT NULL
			GROUP BY anonymous_id
		),
		labeled AS (
			SELECT
				date_trunc($1::text, i.timestamp) AS bucket,
				i.anonymous_id,
				CASE WHEN i.timestamp <= afs.first_seen + INTERVAL '1 second' THEN 'new' ELSE 'returning' END AS visitor_type
			FROM interactions i
			JOIN all_first_seen afs ON afs.anonymous_id = i.anonymous_id
			WHERE i.event_name = 'session_start'
			  AND ${websiteWhereClause}
		)
		SELECT bucket, visitor_type, COUNT(DISTINCT anonymous_id)::int AS value
		FROM labeled
		GROUP BY bucket, visitor_type
		ORDER BY bucket, visitor_type;
	`;

	const result = await pool.query<{
		bucket: Date;
		visitor_type: "new" | "returning";
		value: number;
	}>(query, timeseriesParams(params));

	// Pivot into two series
	const newMap = new Map<string, number>();
	const returningMap = new Map<string, number>();

	for (const row of result.rows) {
		const bucket = typeof row.bucket === "string" ? row.bucket : row.bucket.toISOString();
		if (row.visitor_type === "new") newMap.set(bucket, row.value);
		else returningMap.set(bucket, row.value);
	}

	const allBuckets = Array.from(new Set([...newMap.keys(), ...returningMap.keys()])).sort();

	const series: MetricMultiTimeseriesSeries[] = [
		{
			seriesId: "new",
			label: "New Visitors",
			points: allBuckets.map((b) => ({ bucket: b, value: newMap.get(b) ?? 0 })),
		},
		{
			seriesId: "returning",
			label: "Returning Visitors",
			points: allBuckets.map((b) => ({ bucket: b, value: returningMap.get(b) ?? 0 })),
		},
	];

	return {
		metricId: "new_vs_returning",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: { kind: "multi_timeseries", series },
	};
};

export const getPeakActivity: MetricHandler = async (params, pool) => {
	const locationIds = params.locationId?.length ? params.locationId.map(String) : null;

	const query = `
		SELECT
			EXTRACT(DOW FROM i.timestamp)::int AS day_of_week,
			EXTRACT(HOUR FROM i.timestamp)::int AS hour_of_day,
			COUNT(*)::int AS sessions
		FROM interactions i
		WHERE i.event_name = 'session_start'
		  AND i.franchise_id = $1
		  AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR i.location_id::text = ANY($2::text[]))
		  AND i.timestamp >= $3::timestamptz
		  AND i.timestamp <= $4::timestamptz
		GROUP BY day_of_week, hour_of_day
		ORDER BY day_of_week, hour_of_day;
	`;

	const result = await pool.query<{
		day_of_week: number;
		hour_of_day: number;
		sessions: number;
	}>(query, [String(params.franchiseId), locationIds, params.startDate, params.endDate]);

	const columns: MetricTableColumn[] = [
		{ key: "day_of_week", label: "Day of Week", dataType: "integer" },
		{ key: "hour_of_day", label: "Hour", dataType: "integer" },
		{ key: "sessions", label: "Sessions", dataType: "integer" },
	];

	return {
		metricId: "peak_activity",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "table",
			columns,
			rows: result.rows.map((r) => [r.day_of_week, r.hour_of_day, r.sessions]),
		},
	};
};

export const getCustomerJourneyTime: MetricHandler = async (params, pool) => {
	const locationIds = params.locationId?.length ? params.locationId.map(String) : null;

	const query = `
		WITH first_visits AS (
			SELECT anonymous_id, MIN(timestamp) AS first_visit
			FROM interactions
			WHERE event_name = 'session_start'
			  AND franchise_id = $1
			  AND anonymous_id IS NOT NULL
			GROUP BY anonymous_id
		),
		first_orders AS (
			SELECT anonymous_id, MIN(timestamp) AS first_order
			FROM interactions
			WHERE event_name = 'order_placed'
			  AND franchise_id = $1
			  AND anonymous_id IS NOT NULL
			  AND timestamp >= $3::timestamptz
			  AND timestamp <= $4::timestamptz
			GROUP BY anonymous_id
		)
		SELECT
			AVG(EXTRACT(EPOCH FROM (fo.first_order - fv.first_visit)) / 3600)::numeric AS avg_hours
		FROM first_visits fv
		JOIN first_orders fo ON fo.anonymous_id = fv.anonymous_id
		WHERE fv.anonymous_id IN (
			SELECT DISTINCT anonymous_id
			FROM interactions
			WHERE event_name = 'session_start'
			  AND franchise_id = $1
			  AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR location_id::text = ANY($2::text[]))
		);
	`;

	const result = await pool.query<{ avg_hours: string | null }>(query, [
		String(params.franchiseId),
		locationIds,
		params.startDate,
		params.endDate,
	]);

	const avgHours = result.rows[0]?.avg_hours;
	const rounded = avgHours != null ? Math.round(Number(avgHours) * 10) / 10 : 0;

	return {
		metricId: "customer_journey_time",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: { kind: "scalar", value: rounded, unit: "hours" },
	};
};
