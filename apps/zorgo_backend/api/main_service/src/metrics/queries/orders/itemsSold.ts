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
	SELECT
		i.name AS item_name,
		SUM(oi.quantity * oi.price_at_order) AS revenue,
		SUM(oi.quantity)::int AS quantity
	FROM order_items oi
	JOIN orders o ON o.order_id = oi.order_id
	JOIN items i ON i.item_id = oi.item_id
	JOIN locations l ON l.location_id = o.location_id
	WHERE o.time_placed >= $3::timestamptz AND o.time_placed <= $4::timestamptz
	  AND (${locFilter})
	GROUP BY oi.item_id, i.name
	ORDER BY revenue DESC;
`;

const rankDeltaQuery = `
	WITH current_ranked AS (
		SELECT oi.item_id, i.name AS item_name,
		  ROW_NUMBER() OVER (ORDER BY SUM(oi.quantity * oi.price_at_order) DESC) AS r
		FROM order_items oi
		JOIN orders o ON o.order_id = oi.order_id
		JOIN items i ON i.item_id = oi.item_id
		JOIN locations l ON l.location_id = o.location_id
		WHERE o.time_placed >= $3::timestamptz AND o.time_placed <= $4::timestamptz
		  AND (${locFilter})
		GROUP BY oi.item_id, i.name
	),
	prev_ranked AS (
		SELECT oi.item_id, i.name AS item_name,
		  ROW_NUMBER() OVER (ORDER BY SUM(oi.quantity * oi.price_at_order) DESC) AS r
		FROM order_items oi
		JOIN orders o ON o.order_id = oi.order_id
		JOIN items i ON i.item_id = oi.item_id
		JOIN locations l ON l.location_id = o.location_id
		WHERE o.time_placed >= $5::timestamptz AND o.time_placed < $6::timestamptz
		  AND (${locFilter})
		GROUP BY oi.item_id, i.name
	)
	SELECT c.item_name, (p.r - c.r)::int AS rank_delta
	FROM current_ranked c
	LEFT JOIN prev_ranked p ON p.item_id = c.item_id;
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

	let rankDeltaMap: Map<string, number | null> | undefined;
	if (params.comparison === "previous_period") {
		const { prevStart, prevEnd } = computePreviousPeriod(
			params.startDate,
			params.endDate,
		);
		const rankResult = await pool.query<{
			item_name: string;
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
			rankResult.rows.map((r) => [r.item_name, r.rank_delta]),
		);
	}

	const columns: MetricTableColumn[] = [
		{ key: "name", label: "Item", dataType: "string" },
		{ key: "revenue", label: "Revenue", dataType: "currency" },
		{ key: "quantity", label: "Quantity", dataType: "integer" },
	];
	const rows: (string | number | null)[][] = result.rows.map((r) => {
		const row: (string | number | null)[] = [
			r.item_name,
			Number(r.revenue) || 0,
			r.quantity,
		];
		if (rankDeltaMap !== undefined) {
			row.push(rankDeltaMap.get(r.item_name) ?? null);
		}
		return row;
	});
	if (rankDeltaMap !== undefined) {
		columns.push({ key: "rank_delta", label: "Rank", dataType: "rank_delta" });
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
			columns,
			rows,
		},
	};
};
