import type { Pool } from "pg";
import type {
	InteractionsMetricRequest,
	MetricTableColumn,
} from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { computePreviousPeriod } from "../shared/comparison";

const locFilter =
	"(COALESCE(array_length($1::int[], 1), 0) > 0 AND o.location_id = ANY($1::int[])) OR (COALESCE(array_length($1::int[], 1), 0) = 0 AND l.franchise_id = $2)";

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
		  AND (${locFilter})
		GROUP BY o.order_id, o.customer_id
	)
	SELECT
		c.customer_id,
		COALESCE(NULLIF(TRIM(CONCAT(c.first_name, ' ', c.last_name)), ''), 'Unknown') AS customer_name,
		COUNT(ot.order_id)::int AS times_ordered,
		AVG(ot.order_revenue)::numeric AS avg_order_value,
		SUM(ot.order_revenue)::numeric AS total_value
	FROM order_totals ot
	JOIN customers c ON c.customer_id = ot.customer_id
	GROUP BY c.customer_id, c.first_name, c.last_name
	ORDER BY times_ordered DESC, total_value DESC;
`;

const rankDeltaQuery = `
	WITH order_totals_curr AS (
		SELECT o.order_id, o.customer_id, SUM(oi.quantity * oi.price_at_order) AS order_revenue
		FROM orders o
		JOIN order_items oi ON oi.order_id = o.order_id
		JOIN locations l ON l.location_id = o.location_id
		WHERE o.time_placed >= $3::timestamptz AND o.time_placed <= $4::timestamptz
		  AND (${locFilter})
		GROUP BY o.order_id, o.customer_id
	),
	order_totals_prev AS (
		SELECT o.order_id, o.customer_id, SUM(oi.quantity * oi.price_at_order) AS order_revenue
		FROM orders o
		JOIN order_items oi ON oi.order_id = o.order_id
		JOIN locations l ON l.location_id = o.location_id
		WHERE o.time_placed >= $5::timestamptz AND o.time_placed < $6::timestamptz
		  AND (${locFilter})
		GROUP BY o.order_id, o.customer_id
	),
	curr_agg AS (
		SELECT customer_id, COUNT(*)::int AS times_ordered, SUM(order_revenue)::numeric AS total_value
		FROM order_totals_curr
		GROUP BY customer_id
	),
	prev_agg AS (
		SELECT customer_id, COUNT(*)::int AS times_ordered, SUM(order_revenue)::numeric AS total_value
		FROM order_totals_prev
		GROUP BY customer_id
	),
	current_ranked AS (
		SELECT customer_id, ROW_NUMBER() OVER (ORDER BY times_ordered DESC, total_value DESC) AS r
		FROM curr_agg
	),
	prev_ranked AS (
		SELECT customer_id, ROW_NUMBER() OVER (ORDER BY times_ordered DESC, total_value DESC) AS r
		FROM prev_agg
	)
	SELECT c.customer_id, (p.r - c.r)::int AS rank_delta
	FROM current_ranked c
	LEFT JOIN prev_ranked p ON p.customer_id = c.customer_id;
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
		customer_id: number;
		customer_name: string;
		times_ordered: number;
		avg_order_value: string;
		total_value: string;
	}>(tableQuery, values);

	let rankDeltaMap: Map<number, number | null> | undefined;
	if (params.comparison === "previous_period") {
		const { prevStart, prevEnd } = computePreviousPeriod(
			params.startDate,
			params.endDate,
		);
		const rankResult = await pool.query<{
			customer_id: number;
			rank_delta: number | null;
		}>(rankDeltaQuery, [
			locIds,
			Number(params.franchiseId),
			params.startDate,
			params.endDate,
			prevStart,
			prevEnd,
		]);
		rankDeltaMap = new Map(
			rankResult.rows.map((r) => [r.customer_id, r.rank_delta]),
		);
	}

	const columns: MetricTableColumn[] = [
		{ key: "name", label: "Name", dataType: "string" },
		{ key: "times_ordered", label: "Times Ordered", dataType: "integer" },
		{ key: "avg_order_value", label: "Avg Order Value", dataType: "currency" },
		{ key: "total_value", label: "Total Spent", dataType: "currency" },
	];
	const rows: (string | number | null)[][] = result.rows.map((r) => {
		const row: (string | number | null)[] = [
			r.customer_name,
			r.times_ordered,
			Math.round(Number(r.avg_order_value) || 0),
			Math.round(Number(r.total_value) || 0),
		];
		if (rankDeltaMap !== undefined) {
			row.push(rankDeltaMap.get(r.customer_id) ?? null);
		}
		return row;
	});
	if (rankDeltaMap !== undefined) {
		columns.push({ key: "rank_delta", label: "Rank", dataType: "rank_delta" });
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
			columns,
			rows,
		},
	};
};
