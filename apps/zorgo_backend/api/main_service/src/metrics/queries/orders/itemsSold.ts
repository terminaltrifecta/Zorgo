import type { Pool } from "pg";
import type { InteractionsMetricRequest } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { buildComparison, computePreviousPeriod } from "../shared/comparison";

const tableQuery = `
	SELECT
		i.name AS item_name,
		SUM(oi.quantity * oi.price_at_order) AS revenue,
		SUM(oi.quantity)::int AS quantity
	FROM order_items oi
	JOIN orders o ON o.order_id = oi.order_id
	JOIN items i ON i.item_id = oi.item_id
	JOIN locations l ON l.location_id = o.location_id
	WHERE o.time_placed >= $3::timestamptz AND o.time_placed <= $4::timestamptz
	  AND (
	    (COALESCE(array_length($1::int[], 1), 0) > 0 AND o.location_id = ANY($1::int[]))
	    OR (COALESCE(array_length($1::int[], 1), 0) = 0 AND l.franchise_id = $2)
	  )
	GROUP BY oi.item_id, i.name
	ORDER BY revenue DESC;
`;

const aggregateQuery = `
	SELECT COALESCE(SUM(oi.quantity * oi.price_at_order), 0)::bigint AS total
	FROM order_items oi
	JOIN orders o ON o.order_id = oi.order_id
	JOIN locations l ON l.location_id = o.location_id
	WHERE o.time_placed >= $3::timestamptz AND o.time_placed < $4::timestamptz
	  AND (
	    (COALESCE(array_length($1::int[], 1), 0) > 0 AND o.location_id = ANY($1::int[]))
	    OR (COALESCE(array_length($1::int[], 1), 0) = 0 AND l.franchise_id = $2)
	  )
`;

export const getItemsSold: MetricHandler = async (params, pool) => {
	const locIds = params.locationId?.length ? params.locationId.map(Number) : [];
	const values = [
		locIds,
		Number(params.franchiseId),
		params.startDate,
		params.endDate,
	];
	const result = await pool.query<{
		item_name: string;
		revenue: string;
		quantity: number;
	}>(tableQuery, values);
	const rows: (string | number)[][] = result.rows.map((r) => [
		r.item_name,
		Number(r.revenue) || 0,
		r.quantity,
	]);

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
		const current = rows.reduce((acc, row) => acc + (Number(row[1]) || 0), 0);
		comparison = buildComparison(current, previous);
	}

	return {
		metricId: "items_sold",
		meta: {
			startDate: params.startDate,
			endDate: params.endDate,
			groupSize: params.groupSize,
		},
		result: {
			kind: "table",
			columns: [
				{ key: "name", label: "Item", dataType: "string" },
				{ key: "revenue", label: "Revenue", dataType: "currency" },
				{ key: "quantity", label: "Quantity", dataType: "integer" },
			],
			rows,
		},
		...(comparison && { comparison }),
	};
};
