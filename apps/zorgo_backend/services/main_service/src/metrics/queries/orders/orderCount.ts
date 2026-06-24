import type { Pool } from "pg";
import type { InteractionsMetricRequest } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { buildComparison, computePreviousPeriod } from "../shared/comparison";

function toISO(bucket: Date | string): string {
	return typeof bucket === "string" ? bucket : bucket.toISOString();
}

const timeseriesQuery = `
	SELECT date_trunc($5::text, o.time_placed) AS bucket, count(*)::int AS value
	FROM orders o
	JOIN locations l ON l.location_id = o.location_id
	WHERE o.time_placed >= $3::timestamptz AND o.time_placed <= $4::timestamptz
	  AND (
	    (COALESCE(array_length($1::int[], 1), 0) > 0 AND o.location_id = ANY($1::int[]))
	    OR (COALESCE(array_length($1::int[], 1), 0) = 0 AND l.franchise_id = $2)
	  )
	GROUP BY 1
	ORDER BY 1;
`;

const aggregateQuery = `
	SELECT count(*)::int AS total
	FROM orders o
	JOIN locations l ON l.location_id = o.location_id
	WHERE o.time_placed >= $3::timestamptz AND o.time_placed < $4::timestamptz
	  AND (
	    (COALESCE(array_length($1::int[], 1), 0) > 0 AND o.location_id = ANY($1::int[]))
	    OR (COALESCE(array_length($1::int[], 1), 0) = 0 AND l.franchise_id = $2)
	  )
`;

export const getOrderCount: MetricHandler = async (params, pool) => {
	const locIds = params.locationId?.length ? params.locationId.map(Number) : [];
	const values = [
		locIds,
		Number(params.franchiseId),
		params.startDate,
		params.endDate,
		params.groupSize,
	];
	const result = await pool.query<{ bucket: Date; value: number }>(timeseriesQuery, values);
	const points = result.rows.map((row) => ({
		bucket: toISO(row.bucket),
		value: row.value,
	}));

	let comparison: ReturnType<typeof buildComparison> | undefined;
	if (params.comparison === "previous_period") {
		const { prevStart, prevEnd } = computePreviousPeriod(params.startDate, params.endDate);
		const prevResult = await pool.query<{ total: number }>(aggregateQuery, [
			locIds,
			Number(params.franchiseId),
			prevStart,
			prevEnd,
		]);
		const previous = prevResult.rows[0]?.total ?? 0;
		const current = points.reduce((acc, p) => acc + p.value, 0);
		comparison = buildComparison(current, previous);
	}

	return {
		metricId: "order_count",
		meta: {
			startDate: params.startDate,
			endDate: params.endDate,
			groupSize: params.groupSize,
		},
		result: { kind: "timeseries", points },
		...(comparison && { comparison }),
	};
};
