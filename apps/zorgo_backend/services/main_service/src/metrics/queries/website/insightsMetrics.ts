import type { InteractionsMetricRequest, MetricTableColumn } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { websiteScalarWhere } from "./shared";

const sessionEntryCte = `
	session_entry AS (
		SELECT DISTINCT ON (i.session_id)
			i.session_id,
			i.timestamp,
			COALESCE(
				NULLIF(TRIM(i.properties->'content'->>'referrer'), ''),
				NULLIF(TRIM(i.properties->'metadata'->>'referrer'), ''),
				''
			) AS referrer,
			COALESCE(i.properties->'content'->'utm'->>'source', '') AS utm_source
		FROM interactions i
		WHERE i.event_name = 'page_view'
		  AND i.session_id IS NOT NULL
		  AND ${websiteScalarWhere}
		ORDER BY i.session_id, i.timestamp ASC
	)
`.trim();

const classifySourceSql = `
	CASE
		WHEN LOWER(COALESCE(se.utm_source, '')) LIKE '%facebook%'
			OR LOWER(se.referrer) LIKE '%facebook.com%'
			OR LOWER(se.referrer) LIKE '%fb.com%' THEN 'Facebook'
		WHEN LOWER(COALESCE(se.utm_source, '')) LIKE '%instagram%'
			OR LOWER(se.referrer) LIKE '%instagram.com%' THEN 'Instagram'
		WHEN LOWER(COALESCE(se.utm_source, '')) LIKE '%google%'
			OR LOWER(se.referrer) LIKE '%google.com%' THEN 'Google'
		WHEN LOWER(COALESCE(se.utm_source, '')) LIKE '%twitter%'
			OR LOWER(se.referrer) LIKE '%twitter.com%'
			OR LOWER(se.referrer) LIKE '%x.com%' THEN 'Twitter / X'
		WHEN LOWER(COALESCE(se.utm_source, '')) LIKE '%tiktok%'
			OR LOWER(se.referrer) LIKE '%tiktok.com%' THEN 'TikTok'
		WHEN LOWER(COALESCE(se.utm_source, '')) LIKE '%yelp%'
			OR LOWER(se.referrer) LIKE '%yelp.com%' THEN 'Yelp'
		WHEN se.referrer IS NULL OR TRIM(se.referrer) = '' THEN 'Direct'
		ELSE 'Other'
	END
`.trim();

/** Referrer / UTM bucket totals (franchise-wide website traffic). */
export const getTrafficSources: MetricHandler = async (params, pool) => {
	const query = `
		WITH ${sessionEntryCte},
		classified AS (
			SELECT ${classifySourceSql} AS source_label
			FROM session_entry se
		)
		SELECT
			source_label,
			COUNT(*)::int AS sessions,
			ROUND(
				100.0 * COUNT(*)::numeric
					/ NULLIF((SELECT COUNT(*)::numeric FROM classified), 0),
				1
			) AS pct
		FROM classified
		GROUP BY source_label
		ORDER BY sessions DESC;
	`;

	const result = await pool.query<{
		source_label: string;
		sessions: number;
		pct: string;
	}>(query, [String(params.franchiseId), params.startDate, params.endDate]);

	const columns: MetricTableColumn[] = [
		{ key: "source", label: "Source", dataType: "string" },
		{ key: "sessions", label: "Sessions", dataType: "integer" },
		{ key: "pct", label: "Share (%)", dataType: "number" },
	];

	const rows = result.rows.map((r) => [
		r.source_label,
		r.sessions,
		Number(r.pct),
	]);

	return {
		metricId: "traffic_sources",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "table",
			columns,
			rows,
			totalRows: rows.length,
		},
	};
};

/** Coarse mobile vs desktop from first page_view user_agent per session. */
export const getMobileDesktopSplit: MetricHandler = async (params, pool) => {
	const query = `
		WITH first_ua AS (
			SELECT DISTINCT ON (i.session_id)
				i.session_id,
				COALESCE(i.properties->'metadata'->>'user_agent', '') AS ua
			FROM interactions i
			WHERE i.event_name = 'page_view'
			  AND i.session_id IS NOT NULL
			  AND ${websiteScalarWhere}
			ORDER BY i.session_id, i.timestamp ASC
		),
		typed AS (
			SELECT
				CASE
					WHEN ua = '' THEN 'Unknown'
					WHEN ua ~* '(iphone|ipad|ipod|android.*mobile|webos|blackberry|iemobile|opera mini|mobile/|like mac os x.*mobile)' THEN 'Mobile'
					ELSE 'Desktop'
				END AS device_type
			FROM first_ua
		)
		SELECT
			device_type,
			COUNT(*)::int AS sessions,
			ROUND(
				100.0 * COUNT(*)::numeric
					/ NULLIF((SELECT COUNT(*)::numeric FROM typed), 0),
				1
			) AS pct
		FROM typed
		GROUP BY device_type
		ORDER BY sessions DESC;
	`;

	const result = await pool.query<{
		device_type: string;
		sessions: number;
		pct: string;
	}>(query, [String(params.franchiseId), params.startDate, params.endDate]);

	const columns: MetricTableColumn[] = [
		{ key: "device_type", label: "Device", dataType: "string" },
		{ key: "sessions", label: "Sessions", dataType: "integer" },
		{ key: "pct", label: "Share (%)", dataType: "number" },
	];

	const rows = result.rows.map((r) => [r.device_type, r.sessions, Number(r.pct)]);

	return {
		metricId: "mobile_desktop_split",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "table",
			columns,
			rows,
			totalRows: rows.length,
		},
	};
};

/** Session starts grouped by local hour (dashboard timezone). */
export const getPeakTrafficHours: MetricHandler = async (params, pool) => {
	const tz = params.timezone || "UTC";
	const query = `
		SELECT
			EXTRACT(HOUR FROM (i.timestamp AT TIME ZONE $4::text))::int AS hour_of_day,
			COUNT(*)::int AS sessions
		FROM interactions i
		WHERE i.event_name = 'session_start'
		  AND i.franchise_id = $1
		  AND i.timestamp >= $2::timestamptz
		  AND i.timestamp <= $3::timestamptz
		GROUP BY hour_of_day
		ORDER BY sessions DESC, hour_of_day ASC;
	`;

	const result = await pool.query<{
		hour_of_day: number;
		sessions: number;
	}>(query, [
		String(params.franchiseId),
		params.startDate,
		params.endDate,
		tz,
	]);

	const columns: MetricTableColumn[] = [
		{ key: "hour", label: "Hour (local)", dataType: "integer" },
		{ key: "sessions", label: "Sessions", dataType: "integer" },
	];

	const rows = result.rows.map((r) => [r.hour_of_day, r.sessions]);

	return {
		metricId: "peak_traffic_hours",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: {
			kind: "table",
			columns,
			rows,
			totalRows: rows.length,
		},
	};
};

/**
 * Customers who received an SMS marketer message in-range and later had a website page_view
 * (requires customer_id on interactions — typically logged-in users).
 */
export const getBlastToSiteFollowup: MetricHandler = async (params, pool) => {
	const fid = Number(params.franchiseId);
	const query = `
		WITH blasts AS (
			SELECT DISTINCT om.customer_id, om.sent_at
			FROM outbound_messages om
			WHERE om.franchise_id = $1::int
			  AND om.status = 'sent'
			  AND om.customer_id IS NOT NULL
			  AND om.sent_at >= $2::timestamptz
			  AND om.sent_at <= $3::timestamptz
		),
		recipients AS (
			SELECT COUNT(DISTINCT customer_id)::int AS n FROM blasts
		),
		visited AS (
			SELECT COUNT(DISTINCT b.customer_id)::int AS n
			FROM blasts b
			JOIN interactions i ON i.customer_id::text = b.customer_id::text
			WHERE i.event_name = 'page_view'
			  AND i.franchise_id::text = $4
			  AND i.timestamp > b.sent_at
			  AND i.timestamp <= $3::timestamptz
		)
		SELECT
			r.n AS recipients,
			v.n AS visited_after,
			CASE WHEN r.n > 0
				THEN ROUND(100.0 * v.n::numeric / r.n, 1)
				ELSE 0::numeric
			END AS follow_up_pct
		FROM recipients r, visited v;
	`;

	const result = await pool.query<{
		recipients: number;
		visited_after: number;
		follow_up_pct: string;
	}>(query, [fid, params.startDate, params.endDate, String(params.franchiseId)]);

	const row = result.rows[0] ?? { recipients: 0, visited_after: 0, follow_up_pct: "0" };

	const columns: MetricTableColumn[] = [
		{ key: "measure", label: "Measure", dataType: "string" },
		{ key: "value", label: "Value", dataType: "number" },
	];

	const rows = [
		["Blast recipients (in range)", row.recipients],
		["Visited site after blast", row.visited_after],
		["Follow-up rate (%)", Number(row.follow_up_pct)],

	];

	console.log("blast_to_site_followup", rows);

	return {
		metricId: "blast_to_site_followup",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: { kind: "table", columns, rows, totalRows: rows.length },
	};
};

/** Share of sessions that viewed an item page (/menu/{slug}) and completed an order in-range. */
export const getItemPageToOrderRate: MetricHandler = async (params, pool) => {
	const query = `
		WITH item_sessions AS (
			SELECT DISTINCT i.session_id
			FROM interactions i
			WHERE i.event_name = 'page_view'
			  AND i.franchise_id = $1
			  AND i.timestamp >= $2::timestamptz
			  AND i.timestamp <= $3::timestamptz
			  AND (i.properties->'content'->>'path') LIKE '/menu/%'
			  AND TRIM(TRAILING '/' FROM (i.properties->'content'->>'path')) NOT IN ('', '/menu')
		),
		order_sessions AS (
			SELECT DISTINCT i.session_id
			FROM interactions i
			WHERE i.event_name = 'order_completed'
			  AND i.franchise_id = $1
			  AND i.timestamp >= $2::timestamptz
			  AND i.timestamp <= $3::timestamptz
		),
		converted AS (
			SELECT s.session_id
			FROM item_sessions s
			JOIN order_sessions o ON o.session_id = s.session_id
		)
		SELECT
			(SELECT COUNT(*)::int FROM item_sessions) AS item_sessions,
			(SELECT COUNT(*)::int FROM converted) AS converted_sessions;
	`;

	const result = await pool.query<{
		item_sessions: number;
		converted_sessions: number;
	}>(query, [String(params.franchiseId), params.startDate, params.endDate]);

	const { item_sessions, converted_sessions } = result.rows[0] ?? {
		item_sessions: 0,
		converted_sessions: 0,
	};
	const rate =
		item_sessions > 0
			? Math.round((converted_sessions / item_sessions) * 1000) / 10
			: 0;

	return {
		metricId: "item_page_to_order_rate",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: { kind: "scalar", value: rate, unit: "%" },
	};
};
