import type { MetricId } from "@zorgo/universal/schemas";

export type DashboardCardConfig =
	| {
			metricId: MetricId;
			label: string;
			kind: "timeseries";
			aggregate: "sum" | "mean" | "count";
			format: "currency" | "integer" | "number";
			comparison?: boolean;
	  }
	| {
			metricId: MetricId;
			label: string;
			kind: "table";
			previewRows: number;
			comparison?: boolean;
	  };

export const DASHBOARD_CARDS: DashboardCardConfig[] = [
	{
		metricId: "revenue",
		label: "Revenue",
		kind: "timeseries",
		aggregate: "sum",
		format: "currency",
	},
	{
		metricId: "order_count",
		label: "Orders",
		kind: "timeseries",
		aggregate: "sum",
		format: "integer",
	},
	{
		metricId: "average_order_value",
		label: "Avg Order Value",
		kind: "timeseries",
		aggregate: "mean",
		format: "currency",
	},
	{ metricId: "items_sold", label: "Top Items", kind: "table", previewRows: 3, comparison: false },
	{
		metricId: "top_customers",
		label: "Top Customers",
		kind: "table",
		previewRows: 3,
		comparison: false,
	},
];
