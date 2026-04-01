import type { Pool } from "pg";
import type { InteractionsMetricRequest, MetricResponse } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { scalarParams, timeseriesParams, websiteScalarWhere, websiteWhereClause } from "./shared";

export const getSessionCount: MetricHandler = async (params, pool) => {
	const query = `
		SELECT date_trunc($1::text, i.timestamp) AS bucket, COUNT(*)::int AS value
		FROM interactions i
		WHERE i.event_name = 'session_start'
		  AND ${websiteWhereClause}
		GROUP BY bucket
		ORDER BY bucket;
	`;
	const result = await pool.query<{ bucket: Date; value: number }>(
		query,
		timeseriesParams(params),
	);
	return {
		metricId: "session_count",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "timeseries",
			points: result.rows.map((r) => ({
				bucket: typeof r.bucket === "string" ? r.bucket : r.bucket.toISOString(),
				value: r.value,
			})),
		},
	};
};

export const getUniqueVisitors: MetricHandler = async (params, pool) => {
	const query = `
		SELECT date_trunc($1::text, i.timestamp) AS bucket, COUNT(DISTINCT i.anonymous_id)::int AS value
		FROM interactions i
		WHERE i.event_name = 'session_start'
		  AND i.anonymous_id IS NOT NULL
		  AND ${websiteWhereClause}
		GROUP BY bucket
		ORDER BY bucket;
	`;
	const result = await pool.query<{ bucket: Date; value: number }>(
		query,
		timeseriesParams(params),
	);
	return {
		metricId: "unique_visitors",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "timeseries",
			points: result.rows.map((r) => ({
				bucket: typeof r.bucket === "string" ? r.bucket : r.bucket.toISOString(),
				value: r.value,
			})),
		},
	};
};

export const getAvgSessionDuration: MetricHandler = async (params, pool) => {
	const query = `
		SELECT AVG((i.properties->'content'->>'duration_ms')::numeric) AS avg_ms
		FROM interactions i
		WHERE i.event_name = 'session_end'
		  AND (i.properties->'content'->>'duration_ms') IS NOT NULL
		  AND ${websiteScalarWhere}
	`;
	const result = await pool.query<{ avg_ms: string | null }>(
		query,
		scalarParams(params),
	);
	const avgMs = result.rows[0]?.avg_ms;
	const avgSeconds = avgMs != null ? Math.round(Number(avgMs) / 1000) : 0;
	return {
		metricId: "avg_session_duration",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: { kind: "scalar", value: avgSeconds, unit: "seconds" },
	};
};

export const getBounceRate: MetricHandler = async (params, pool) => {
	const query = `
		SELECT
			COUNT(*) FILTER (WHERE (i.properties->'content'->>'pages_visited')::int <= 1)::numeric
				/ NULLIF(COUNT(*), 0) * 100 AS bounce_rate
		FROM interactions i
		WHERE i.event_name = 'session_end'
		  AND (i.properties->'content'->>'pages_visited') IS NOT NULL
		  AND ${websiteScalarWhere}
	`;
	const result = await pool.query<{ bounce_rate: string | null }>(
		query,
		scalarParams(params),
	);
	const rate = result.rows[0]?.bounce_rate;
	return {
		metricId: "bounce_rate",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: { kind: "scalar", value: rate != null ? Math.round(Number(rate) * 10) / 10 : 0, unit: "%" },
	};
};

export const getPagesPerSession: MetricHandler = async (params, pool) => {
	const query = `
		SELECT AVG((i.properties->'content'->>'pages_visited')::numeric) AS avg_pages
		FROM interactions i
		WHERE i.event_name = 'session_end'
		  AND (i.properties->'content'->>'pages_visited') IS NOT NULL
		  AND ${websiteScalarWhere}
	`;
	const result = await pool.query<{ avg_pages: string | null }>(
		query,
		scalarParams(params),
	);
	const avg = result.rows[0]?.avg_pages;
	return {
		metricId: "pages_per_session",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: { kind: "scalar", value: avg != null ? Math.round(Number(avg) * 10) / 10 : 0, unit: "pages" },
	};
};
