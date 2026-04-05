import type { Pool } from "pg";
import type { InteractionsMetricRequest, MetricTableColumn } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { scalarParams, websiteScalarWhere } from "./shared";

export const getPagePerformance: MetricHandler = async (params, pool) => {
	// $1=franchiseId, $2=locationIds, $3=startDate, $4=endDate, $5=pageSize, $6=offset
	const locationIds = params.locationId?.length ? params.locationId.map(String) : null;
	const offset = (params.page - 1) * params.pageSize;

	const query = `
		WITH page_views AS (
			SELECT
				i.properties->'content'->>'path' AS path,
				COUNT(*)::int AS views
			FROM interactions i
			WHERE i.event_name = 'page_view'
			  AND (i.properties->'content'->>'path') IS NOT NULL
			  AND i.franchise_id = $1
			  AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR i.location_id::text = ANY($2::text[]))
			  AND i.timestamp >= $3::timestamptz
			  AND i.timestamp <= $4::timestamptz
			GROUP BY path
		),
		page_exits AS (
			SELECT
				i.properties->'content'->>'path' AS path,
				AVG((i.properties->'content'->>'duration_ms')::numeric) AS avg_duration_ms,
				COUNT(*)::int AS exit_count
			FROM interactions i
			WHERE i.event_name = 'page_exit'
			  AND (i.properties->'content'->>'path') IS NOT NULL
			  AND i.franchise_id = $1
			  AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR i.location_id::text = ANY($2::text[]))
			  AND i.timestamp >= $3::timestamptz
			  AND i.timestamp <= $4::timestamptz
			GROUP BY path
		),
		combined AS (
			SELECT
				pv.path,
				pv.views,
				ROUND(COALESCE(pe.avg_duration_ms, 0) / 1000, 1) AS avg_time_on_page_s,
				CASE WHEN pv.views > 0
					THEN ROUND(COALESCE(pe.exit_count, 0)::numeric / pv.views * 100, 1)
					ELSE 0
				END AS exit_rate
			FROM page_views pv
			LEFT JOIN page_exits pe ON pe.path = pv.path
		)
		SELECT *, COUNT(*) OVER () AS total_rows FROM combined
		ORDER BY views DESC
		LIMIT $5 OFFSET $6;
	`;

	const result = await pool.query<{
		path: string;
		views: number;
		avg_time_on_page_s: string;
		exit_rate: string;
		total_rows: string;
	}>(query, [
		String(params.franchiseId),
		locationIds,
		params.startDate,
		params.endDate,
		params.pageSize,
		offset,
	]);

	const columns: MetricTableColumn[] = [
		{ key: "path", label: "Page", dataType: "string" },
		{ key: "views", label: "Views", dataType: "integer" },
		{ key: "avg_time_on_page_s", label: "Avg. Time on Page (s)", dataType: "number" },
		{ key: "exit_rate", label: "Exit Rate (%)", dataType: "number" },
	];

	const rows = result.rows.map((r) => [
		r.path,
		r.views,
		Number(r.avg_time_on_page_s),
		Number(r.exit_rate),
	]);

	return {
		metricId: "page_performance",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "table",
			columns,
			rows,
			totalRows: result.rows[0] ? Number(result.rows[0].total_rows) : 0,
		},
	};
};

export const getTopLandingPages: MetricHandler = async (params, pool) => {
	const locationIds = params.locationId?.length ? params.locationId.map(String) : null;
	const offset = (params.page - 1) * params.pageSize;

	const query = `
		SELECT
			i.properties->'content'->>'landing_page' AS landing_page,
			COUNT(*)::int AS sessions,
			COUNT(*) OVER () AS total_rows
		FROM interactions i
		WHERE i.event_name = 'session_start'
		  AND (i.properties->'content'->>'landing_page') IS NOT NULL
		  AND i.franchise_id = $1
		  AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR i.location_id::text = ANY($2::text[]))
		  AND i.timestamp >= $3::timestamptz
		  AND i.timestamp <= $4::timestamptz
		GROUP BY landing_page
		ORDER BY sessions DESC
		LIMIT $5 OFFSET $6;
	`;

	const result = await pool.query<{
		landing_page: string;
		sessions: number;
		total_rows: string;
	}>(query, [
		String(params.franchiseId),
		locationIds,
		params.startDate,
		params.endDate,
		params.pageSize,
		offset,
	]);

	const columns: MetricTableColumn[] = [
		{ key: "landing_page", label: "Landing Page", dataType: "string" },
		{ key: "sessions", label: "Sessions", dataType: "integer" },
	];

	return {
		metricId: "top_landing_pages",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "table",
			columns,
			rows: result.rows.map((r) => [r.landing_page, r.sessions]),
			totalRows: result.rows[0] ? Number(result.rows[0].total_rows) : 0,
		},
	};
};

export const getTopExitPages: MetricHandler = async (params, pool) => {
	const locationIds = params.locationId?.length ? params.locationId.map(String) : null;
	const offset = (params.page - 1) * params.pageSize;

	const query = `
		SELECT
			i.properties->'content'->>'path' AS path,
			COUNT(*)::int AS exits,
			COUNT(*) OVER () AS total_rows
		FROM interactions i
		WHERE i.event_name = 'page_exit'
		  AND (i.properties->'content'->>'path') IS NOT NULL
		  AND i.franchise_id = $1
		  AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR i.location_id::text = ANY($2::text[]))
		  AND i.timestamp >= $3::timestamptz
		  AND i.timestamp <= $4::timestamptz
		GROUP BY path
		ORDER BY exits DESC
		LIMIT $5 OFFSET $6;
	`;

	const result = await pool.query<{
		path: string;
		exits: number;
		total_rows: string;
	}>(query, [
		String(params.franchiseId),
		locationIds,
		params.startDate,
		params.endDate,
		params.pageSize,
		offset,
	]);

	const columns: MetricTableColumn[] = [
		{ key: "path", label: "Page", dataType: "string" },
		{ key: "exits", label: "Exits", dataType: "integer" },
	];

	return {
		metricId: "top_exit_pages",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "table",
			columns,
			rows: result.rows.map((r) => [r.path, r.exits]),
			totalRows: result.rows[0] ? Number(result.rows[0].total_rows) : 0,
		},
	};
};
