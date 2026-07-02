import type { Pool } from "pg";
import type { InteractionsMetricRequest } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { buildComparison, computePreviousPeriod } from "../shared/comparison";

function toISO(bucket: Date | string): string {
	return typeof bucket === "string" ? bucket : bucket.toISOString();
}

const timeseriesQuery = `
	WITH order_rev AS (
		SELECT
			o.order_id,
			o.time_placed,
			SUM(oi.quantity * oi.price_at_order) AS rev
		FROM orders o
		JOIN order_items oi ON oi.order_id = o.order_id
		JOIN locations l ON l.location_id = o.location_id
		WHERE o.time_placed >= $3::timestamptz AND o.time_placed <= $4::timestamptz
		  AND (
		    (COALESCE(array_length($1::int[], 1), 0) > 0 AND o.location_id = ANY($1::int[]))
		    OR (COALESCE(array_length($1::int[], 1), 0) = 0 AND l.franchise_id = $2)
		  )
		GROUP BY o.order_id, o.time_placed
	)
	SELECT date_trunc($5::text, time_placed) AS bucket, SUM(rev)::bigint AS value
	FROM order_rev
	GROUP BY 1
	ORDER BY 1;
`;

const aggregateQuery = `
	SELECT COALESCE(SUM(oi.quantity * oi.price_at_order), 0)::bigint AS total
	FROM orders o
	JOIN order_items oi ON oi.order_id = o.order_id
	JOIN locations l ON l.location_id = o.location_id
	WHERE o.time_placed >= $3::timestamptz AND o.time_placed < $4::timestamptz
	  AND (
	    (COALESCE(array_length($1::int[], 1), 0) > 0 AND o.location_id = ANY($1::int[]))
	    OR (COALESCE(array_length($1::int[], 1), 0) = 0 AND l.franchise_id = $2)
	  )
`;

export const getRevenue: MetricHandler = async (params, pool) => {
	const locIds = params.locationId?.length ? params.locationId.map(Number) : [];
	const values = [
		locIds,
		Number(params.franchiseId),
		params.startDate,
		params.endDate,
		params.groupSize,
	];
	const result = await pool.query<{ bucket: Date; value: string }>(timeseriesQuery, values);
	const points = result.rows.map((row) => ({
		bucket: toISO(row.bucket),
		value: Number(row.value) || 0,
	}));

	let comparison: ReturnType<typeof buildComparison> | undefined;
	if (params.comparison === "previous_period") {
		const { prevStart, prevEnd } = computePreviousPeriod(params.startDate, params.endDate);
		const prevResult = await pool.query<{ total: string }>(aggregateQuery, [
			locIds,
			Number(params.franchiseId),
			prevStart,
			prevEnd,
		]);
		const previous = Number(prevResult.rows[0]?.total ?? 0);
		const current = points.reduce((acc, p) => acc + p.value, 0);
		comparison = buildComparison(current, previous);
	}

	return {
		metricId: "revenue",
		meta: {
			startDate: params.startDate,
			endDate: params.endDate,
			groupSize: params.groupSize,
		},
		result: { kind: "timeseries", points },
		...(comparison && { comparison }),
	};
};
