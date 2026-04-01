import type { Pool } from "pg";
import type { InteractionsMetricRequest, MetricFunnelStage } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { computePreviousPeriod } from "../shared/comparison";

function locFilter(startIdx: number) {
	return `($${startIdx}::text[] IS NULL OR COALESCE(array_length($${startIdx}::text[], 1), 0) = 0 OR i.location_id::text = ANY($${startIdx}::text[]))`;
}

async function queryStageCount(
	pool: Pool,
	eventName: string,
	franchiseId: string,
	locationIds: string[] | null,
	startDate: string,
	endDate: string,
	extraCondition?: string,
): Promise<number> {
	const extra = extraCondition ? `AND ${extraCondition}` : "";
	const query = `
		SELECT COUNT(DISTINCT i.anonymous_id)::int AS cnt
		FROM interactions i
		WHERE i.event_name = $1
		  AND i.anonymous_id IS NOT NULL
		  AND i.franchise_id = $2
		  AND ($3::text[] IS NULL OR COALESCE(array_length($3::text[], 1), 0) = 0 OR i.location_id::text = ANY($3::text[]))
		  AND i.timestamp >= $4::timestamptz
		  AND i.timestamp <= $5::timestamptz
		  ${extra}
	`;
	const result = await pool.query<{ cnt: number }>(query, [
		eventName,
		franchiseId,
		locationIds,
		startDate,
		endDate,
	]);
	return result.rows[0]?.cnt ?? 0;
}

async function queryBrowsedCount(
	pool: Pool,
	franchiseId: string,
	locationIds: string[] | null,
	startDate: string,
	endDate: string,
): Promise<number> {
	const query = `
		SELECT COUNT(DISTINCT session_id)::int AS cnt
		FROM (
			SELECT i.session_id, COUNT(*)::int AS page_count
			FROM interactions i
			WHERE i.event_name = 'page_view'
			  AND i.franchise_id = $1
			  AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR i.location_id::text = ANY($2::text[]))
			  AND i.timestamp >= $3::timestamptz
			  AND i.timestamp <= $4::timestamptz
			GROUP BY i.session_id
			HAVING COUNT(*) >= 2
		) sub;
	`;
	const result = await pool.query<{ cnt: number }>(query, [
		franchiseId,
		locationIds,
		startDate,
		endDate,
	]);
	return result.rows[0]?.cnt ?? 0;
}

async function querySessionCount(
	pool: Pool,
	franchiseId: string,
	locationIds: string[] | null,
	startDate: string,
	endDate: string,
): Promise<number> {
	const query = `
		SELECT COUNT(*)::int AS cnt
		FROM interactions i
		WHERE i.event_name = 'session_start'
		  AND i.franchise_id = $1
		  AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR i.location_id::text = ANY($2::text[]))
		  AND i.timestamp >= $3::timestamptz
		  AND i.timestamp <= $4::timestamptz;
	`;
	const result = await pool.query<{ cnt: number }>(query, [
		franchiseId,
		locationIds,
		startDate,
		endDate,
	]);
	return result.rows[0]?.cnt ?? 0;
}

function conversionRate(current: number, previous: number): number | undefined {
	if (previous === 0) return undefined;
	return Math.round((current / previous) * 1000) / 10;
}

function valueDelta(current: number, prev: number) {
	return {
		absolute: current - prev,
		percent: prev > 0 ? Math.round(((current - prev) / prev) * 1000) / 10 : 0,
	};
}

export const getWebsiteConversionFunnel: MetricHandler = async (params, pool) => {
	const franchiseId = String(params.franchiseId);
	const locationIds = params.locationId?.length ? params.locationId.map(String) : null;
	const { startDate, endDate } = params;

	const [sessions, browsed, placed, completed] = await Promise.all([
		querySessionCount(pool, franchiseId, locationIds, startDate, endDate),
		queryBrowsedCount(pool, franchiseId, locationIds, startDate, endDate),
		queryStageCount(pool, "order_placed", franchiseId, locationIds, startDate, endDate),
		queryStageCount(pool, "order_completed", franchiseId, locationIds, startDate, endDate),
	]);

	let prevSessions = 0, prevBrowsed = 0, prevPlaced = 0, prevCompleted = 0;
	if (params.comparison === "previous_period") {
		const { prevStart, prevEnd } = computePreviousPeriod(startDate, endDate);
		[prevSessions, prevBrowsed, prevPlaced, prevCompleted] = await Promise.all([
			querySessionCount(pool, franchiseId, locationIds, prevStart, prevEnd),
			queryBrowsedCount(pool, franchiseId, locationIds, prevStart, prevEnd),
			queryStageCount(pool, "order_placed", franchiseId, locationIds, prevStart, prevEnd),
			queryStageCount(pool, "order_completed", franchiseId, locationIds, prevStart, prevEnd),
		]);
	}

	const withComparison = params.comparison === "previous_period";

	const stages: MetricFunnelStage[] = [
		{
			stageId: "sessions",
			label: "Sessions",
			value: sessions,
			...(withComparison && {
				comparison: {
					previousValue: prevSessions,
					valueDelta: valueDelta(sessions, prevSessions),
				},
			}),
		},
		{
			stageId: "browsed_menu",
			label: "Browsed Menu",
			value: browsed,
			conversionRate: conversionRate(browsed, sessions),
			...(withComparison && {
				comparison: {
					previousValue: prevBrowsed,
					valueDelta: valueDelta(browsed, prevBrowsed),
					previousConversionRate: conversionRate(prevBrowsed, prevSessions),
				},
			}),
		},
		{
			stageId: "order_placed",
			label: "Placed Order",
			value: placed,
			conversionRate: conversionRate(placed, browsed),
			...(withComparison && {
				comparison: {
					previousValue: prevPlaced,
					valueDelta: valueDelta(placed, prevPlaced),
					previousConversionRate: conversionRate(prevPlaced, prevBrowsed),
				},
			}),
		},
		{
			stageId: "order_completed",
			label: "Completed Order",
			value: completed,
			conversionRate: conversionRate(completed, placed),
			...(withComparison && {
				comparison: {
					previousValue: prevCompleted,
					valueDelta: valueDelta(completed, prevCompleted),
					previousConversionRate: conversionRate(prevCompleted, prevPlaced),
				},
			}),
		},
	];

	return {
		metricId: "website_conversion_funnel",
		meta: { startDate, endDate, groupSize: params.groupSize },
		result: { kind: "funnel", stages },
	};
};

export const getVisitToOrderRate: MetricHandler = async (params, pool) => {
	const locationIds = params.locationId?.length ? params.locationId.map(String) : null;

	const query = `
		WITH session_visitors AS (
			SELECT DISTINCT i.anonymous_id
			FROM interactions i
			WHERE i.event_name = 'session_start'
			  AND i.anonymous_id IS NOT NULL
			  AND i.franchise_id = $1
			  AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR i.location_id::text = ANY($2::text[]))
			  AND i.timestamp >= $3::timestamptz
			  AND i.timestamp <= $4::timestamptz
		),
		ordering_visitors AS (
			SELECT DISTINCT i.anonymous_id
			FROM interactions i
			WHERE i.event_name = 'order_completed'
			  AND i.anonymous_id IS NOT NULL
			  AND i.franchise_id = $1
			  AND i.timestamp >= $3::timestamptz
			  AND i.timestamp <= $4::timestamptz
		)
		SELECT
			COUNT(DISTINCT sv.anonymous_id)::int AS total_visitors,
			COUNT(DISTINCT ov.anonymous_id)::int AS ordering_visitors
		FROM session_visitors sv
		LEFT JOIN ordering_visitors ov ON ov.anonymous_id = sv.anonymous_id;
	`;

	const result = await pool.query<{
		total_visitors: number;
		ordering_visitors: number;
	}>(query, [String(params.franchiseId), locationIds, params.startDate, params.endDate]);

	const { total_visitors, ordering_visitors } = result.rows[0] ?? { total_visitors: 0, ordering_visitors: 0 };
	const rate = total_visitors > 0 ? Math.round((ordering_visitors / total_visitors) * 1000) / 10 : 0;

	return {
		metricId: "visit_to_order_rate",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: { kind: "scalar", value: rate, unit: "%" },
	};
};
