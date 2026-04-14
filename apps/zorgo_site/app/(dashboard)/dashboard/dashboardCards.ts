import type { MetricId } from "@zorgo/universal/schemas";
import type { MetricCardSize } from "./components/MetricCard";
import type {
	MetricFormat,
	Aggregate,
} from "./components/metricTypes/shared/formatters";

export type DashboardCardConfig =
	| {
			metricId: MetricId;
			label: string;
			kind: "timeseries";
			aggregate: Aggregate;
			format: MetricFormat;
			size?: MetricCardSize;
			comparison?: boolean;
	  }
	| {
			metricId: MetricId;
			label: string;
			kind: "table";
			previewRows: number;
			size?: MetricCardSize;
			comparison?: boolean;
	  }
	| {
			metricId: MetricId;
			label: string;
			kind: "scalar";
			format?: MetricFormat;
			size?: MetricCardSize;
			comparison?: boolean;
	  }
	| {
			metricId: MetricId;
			label: string;
			kind: "funnel";
			size?: MetricCardSize;
			comparison?: boolean;
	  };

export const DASHBOARD_CARDS: DashboardCardConfig[] = [
	{
		metricId: "revenue",
		label: "Revenue",
		kind: "timeseries",
		aggregate: "sum",
		format: "currency",
		size: "big",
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
	{
		metricId: "items_sold",
		label: "Top Items",
		kind: "table",
		previewRows: 3,
		size: "big",
		comparison: true,
	},
	{
		metricId: "top_customers",
		label: "Top Customers",
		kind: "table",
		previewRows: 3,
		size: "big",
		comparison: true,
	},
	{
		metricId: "session_count",
		label: "Session Count",
		kind: "timeseries",
		aggregate: "sum",
		format: "integer",
	},
	{
		metricId: "page_performance",
		label: "Top pages (views & time on page)",
		kind: "table",
		previewRows: 5,
		size: "big",
		comparison: false,
	},
	{
		metricId: "traffic_sources",
		label: "Traffic sources",
		kind: "table",
		previewRows: 8,
		size: "default",
		comparison: false,
	},
	{
		metricId: "mobile_desktop_split",
		label: "Mobile vs desktop",
		kind: "table",
		previewRows: 4,
		size: "small",
		comparison: false,
	},
	{
		metricId: "peak_traffic_hours",
		label: "Peak traffic hours",
		kind: "table",
		previewRows: 8,
		size: "default",
		comparison: false,
	},
	{
		metricId: "blast_to_site_followup",
		label: "SMS blast → site visits",
		kind: "table",
		previewRows: 4,
		size: "small",
		comparison: false,
	},
	{
		metricId: "item_page_to_order_rate",
		label: "Item page → order (session)",
		kind: "scalar",
		format: "number",
		size: "small",
		comparison: false,
	},
	{
		metricId: "bounce_rate",
		label: "Bounce Rate",
		kind: "scalar",
		format: "number",
		size: "small",
		comparison: true,
	},
	{
		metricId: "visit_to_order_rate",
		label: "Visit-to-Order Rate",
		kind: "scalar",
		format: "number",
		size: "small",
		comparison: true,
	},
	{
		metricId: "website_conversion_funnel",
		label: "Conversion Funnel",
		kind: "funnel",
		size: "big",
		comparison: true,
	},
];
