import type { Pool } from "pg";
import type { InteractionsMetricRequest, MetricTableColumn, MetricMultiTimeseriesSeries } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { timeseriesParams, websiteWhereClause } from "./shared";

// Classify a referrer URL into a named traffic source
function classifyReferrer(referrer: string | null, utmSource: string | null): string {
	const src = (utmSource || "").toLowerCase();
	const ref = (referrer || "").toLowerCase();

	if (src.includes("facebook") || ref.includes("facebook.com") || ref.includes("fb.com")) return "facebook";
	if (src.includes("instagram") || ref.includes("instagram.com")) return "instagram";
	if (src.includes("google") || ref.includes("google.com")) return "google";
	if (src.includes("twitter") || ref.includes("twitter.com") || ref.includes("x.com")) return "twitter_x";
	if (src.includes("tiktok") || ref.includes("tiktok.com")) return "tiktok";
	if (src.includes("yelp") || ref.includes("yelp.com")) return "yelp";
	if (ref === "" || ref === null || ref === undefined) return "direct";
	return "other";
}

export const getReferralBreakdown: MetricHandler = async (params, pool) => {
	const query = `
		SELECT
			date_trunc($1::text, i.timestamp) AS bucket,
			COALESCE(i.properties->'content'->>'referrer', '') AS referrer,
			COALESCE(i.properties->'content'->'utm'->>'source', '') AS utm_source
		FROM interactions i
		WHERE i.event_name = 'session_start'
		  AND ${websiteWhereClause}
		ORDER BY bucket;
	`;

	const result = await pool.query<{
		bucket: Date;
		referrer: string;
		utm_source: string;
	}>(query, timeseriesParams(params));

	// Group into series per source
	const seriesMap = new Map<string, Map<string, number>>();

	for (const row of result.rows) {
		const bucketStr = typeof row.bucket === "string" ? row.bucket : row.bucket.toISOString();
		const source = classifyReferrer(row.referrer, row.utm_source);

		if (!seriesMap.has(source)) seriesMap.set(source, new Map());
		const buckets = seriesMap.get(source)!;
		buckets.set(bucketStr, (buckets.get(bucketStr) ?? 0) + 1);
	}

	const sourceLabels: Record<string, string> = {
		direct: "Direct",
		facebook: "Facebook",
		instagram: "Instagram",
		google: "Google",
		twitter_x: "Twitter / X",
		tiktok: "TikTok",
		yelp: "Yelp",
		other: "Other",
	};

	const series: MetricMultiTimeseriesSeries[] = Array.from(seriesMap.entries()).map(
		([sourceId, buckets]) => ({
			seriesId: sourceId,
			label: sourceLabels[sourceId] ?? sourceId,
			points: Array.from(buckets.entries())
				.map(([bucket, value]) => ({ bucket, value }))
				.sort((a, b) => a.bucket.localeCompare(b.bucket)),
		}),
	);

	return {
		metricId: "referral_breakdown",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: { kind: "multi_timeseries", series },
	};
};

export const getUtmCampaignPerformance: MetricHandler = async (params, pool) => {
	const locationIds = params.locationId?.length ? params.locationId.map(String) : null;
	const offset = (params.page - 1) * params.pageSize;

	const query = `
		WITH sessions AS (
			SELECT
				COALESCE(i.properties->'content'->'utm'->>'source', '') AS utm_source,
				COALESCE(i.properties->'content'->'utm'->>'medium', '') AS utm_medium,
				COALESCE(i.properties->'content'->'utm'->>'campaign', '') AS utm_campaign,
				i.anonymous_id
			FROM interactions i
			WHERE i.event_name = 'session_start'
			  AND i.properties->'content'->'utm' IS NOT NULL
			  AND i.properties->'content'->>'utm' != 'null'
			  AND i.franchise_id = $1
			  AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR i.location_id::text = ANY($2::text[]))
			  AND i.timestamp >= $3::timestamptz
			  AND i.timestamp <= $4::timestamptz
		),
		completed AS (
			SELECT DISTINCT anonymous_id
			FROM interactions
			WHERE event_name = 'order_completed'
			  AND franchise_id = $1
			  AND timestamp >= $3::timestamptz
			  AND timestamp <= $4::timestamptz
		),
		agg AS (
			SELECT
				s.utm_source,
				s.utm_medium,
				s.utm_campaign,
				COUNT(*)::int AS sessions,
				COUNT(DISTINCT CASE WHEN c.anonymous_id IS NOT NULL THEN s.anonymous_id END)::int AS orders
			FROM sessions s
			LEFT JOIN completed c ON c.anonymous_id = s.anonymous_id
			GROUP BY s.utm_source, s.utm_medium, s.utm_campaign
		)
		SELECT
			*,
			CASE WHEN sessions > 0
				THEN ROUND(orders::numeric / sessions * 100, 1)
				ELSE 0
			END AS conversion_rate,
			COUNT(*) OVER () AS total_rows
		FROM agg
		ORDER BY sessions DESC
		LIMIT $5 OFFSET $6;
	`;

	const result = await pool.query<{
		utm_source: string;
		utm_medium: string;
		utm_campaign: string;
		sessions: number;
		orders: number;
		conversion_rate: string;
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
		{ key: "utm_source", label: "Source", dataType: "string" },
		{ key: "utm_medium", label: "Medium", dataType: "string" },
		{ key: "utm_campaign", label: "Campaign", dataType: "string" },
		{ key: "sessions", label: "Sessions", dataType: "integer" },
		{ key: "orders", label: "Orders", dataType: "integer" },
		{ key: "conversion_rate", label: "Conversion Rate (%)", dataType: "number" },
	];

	return {
		metricId: "utm_campaign_performance",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "table",
			columns,
			rows: result.rows.map((r) => [
				r.utm_source,
				r.utm_medium,
				r.utm_campaign,
				r.sessions,
				r.orders,
				Number(r.conversion_rate),
			]),
			totalRows: result.rows[0] ? Number(result.rows[0].total_rows) : 0,
		},
	};
};

export const getShortUrlClicks: MetricHandler = async (params, pool) => {
	const query = `
		SELECT date_trunc($1::text, i.timestamp) AS bucket, COUNT(*)::int AS value
		FROM interactions i
		WHERE i.event_name = 'short_url_click'
		  AND ${websiteWhereClause}
		GROUP BY bucket
		ORDER BY bucket;
	`;

	const result = await pool.query<{ bucket: Date; value: number }>(
		query,
		timeseriesParams(params),
	);

	return {
		metricId: "short_url_clicks",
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

export const getShortUrlPerformance: MetricHandler = async (params, pool) => {
	const locationIds = params.locationId?.length ? params.locationId.map(String) : null;
	const offset = (params.page - 1) * params.pageSize;

	const query = `
		SELECT
			i.properties->'content'->>'slug' AS slug,
			COUNT(*)::int AS clicks,
			COUNT(DISTINCT COALESCE(NULLIF(i.properties->'content'->>'referrer', ''), 'direct')) AS unique_referrers,
			COUNT(*) OVER () AS total_rows
		FROM interactions i
		WHERE i.event_name = 'short_url_click'
		  AND (i.properties->'content'->>'slug') IS NOT NULL
		  AND i.franchise_id = $1
		  AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR i.location_id::text = ANY($2::text[]))
		  AND i.timestamp >= $3::timestamptz
		  AND i.timestamp <= $4::timestamptz
		GROUP BY slug
		ORDER BY clicks DESC
		LIMIT $5 OFFSET $6;
	`;

	const result = await pool.query<{
		slug: string;
		clicks: number;
		unique_referrers: string;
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
		{ key: "slug", label: "Short URL", dataType: "string" },
		{ key: "clicks", label: "Total Clicks", dataType: "integer" },
		{ key: "unique_referrers", label: "Traffic Sources", dataType: "integer" },
	];

	return {
		metricId: "short_url_performance",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "table",
			columns,
			rows: result.rows.map((r) => [r.slug, r.clicks, Number(r.unique_referrers)]),
			totalRows: result.rows[0] ? Number(result.rows[0].total_rows) : 0,
		},
	};
};
