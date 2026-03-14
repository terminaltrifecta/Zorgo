import type { Pool } from "pg";
import type { InteractionsMetricRequest } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { buildComparison, computePreviousPeriod } from "../shared/comparison";

const tableQuery = `
	WITH order_totals AS (
		SELECT
			o.order_id,
			o.customer_id,
			SUM(oi.quantity * oi.price_at_order) AS order_revenue
		FROM orders o
		JOIN order_items oi ON oi.order_id = o.order_id
		JOIN locations l ON l.location_id = o.location_id
		WHERE o.time_placed >= $3::timestamptz AND o.time_placed <= $4::timestamptz
		  AND (
		    (COALESCE(array_length($1::int[], 1), 0) > 0 AND o.location_id = ANY($1::int[]))
		    OR (COALESCE(array_length($1::int[], 1), 0) = 0 AND l.franchise_id = $2)
		  )
		GROUP BY o.order_id, o.customer_id
	)
	SELECT
		COALESCE(NULLIF(TRIM(CONCAT(c.first_name, ' ', c.last_name)), ''), 'Unknown') AS customer_name,
		COUNT(ot.order_id)::int AS times_ordered,
		AVG(ot.order_revenue)::numeric AS avg_order_value,
		SUM(ot.order_revenue)::numeric AS total_value
	FROM order_totals ot
	JOIN customers c ON c.customer_id = ot.customer_id
	GROUP BY c.customer_id, c.first_name, c.last_name
	ORDER BY times_ordered DESC, total_value DESC;
`;

const aggregateQuery = `
	SELECT COUNT(DISTINCT o.customer_id)::int AS total
	FROM orders o
	JOIN locations l ON l.location_id = o.location_id
	WHERE o.time_placed >= $3::timestamptz AND o.time_placed < $4::timestamptz
	  AND (
	    (COALESCE(array_length($1::int[], 1), 0) > 0 AND o.location_id = ANY($1::int[]))
	    OR (COALESCE(array_length($1::int[], 1), 0) = 0 AND l.franchise_id = $2)
	  )
`;

export const getTopCustomers: MetricHandler = async (params, pool) => {
	const locIds = params.locationId?.length ? params.locationId.map(Number) : [];
	const values = [
		locIds,
		Number(params.franchiseId),
		params.startDate,
		params.endDate,
	];
	const result = await pool.query<{
		customer_name: string;
		times_ordered: number;
		avg_order_value: string;
		total_value: string;
	}>(tableQuery, values);
	const rows: (string | number)[][] = result.rows.map((r) => [
		r.customer_name,
		r.times_ordered,
		Math.round(Number(r.avg_order_value) || 0),
		Math.round(Number(r.total_value) || 0),
	]);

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
		const current = rows.length;
		comparison = buildComparison(current, previous);
	}

	return {
		metricId: "top_customers",
		meta: {
			startDate: params.startDate,
			endDate: params.endDate,
			groupSize: params.groupSize,
		},
		result: {
			kind: "table",
			columns: [
				{ key: "name", label: "Name", dataType: "string" },
				{ key: "times_ordered", label: "Times Ordered", dataType: "integer" },
				{ key: "avg_order_value", label: "Avg Order Value", dataType: "currency" },
				{ key: "total_value", label: "Total Spent", dataType: "currency" },
			],
			rows,
		},
		...(comparison && { comparison }),
	};
};
