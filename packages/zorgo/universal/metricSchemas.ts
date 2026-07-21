import { z } from "zod";
import { Source, SourceSchema } from "./types/sources";

// =================================================================
// Metrics (interactions-based)
// =================================================================

// --------------- Shared primitives ---------------

export const MetricValueSchema = z.union([
	z.number(),
	z.string(),
	z.boolean(),
	z.null(),
]);
export type MetricValue = z.infer<typeof MetricValueSchema>;

export const TimeseriesPointSchema = z.object({
	bucket: z.string(),
	value: z.number(),
	meta: z.record(z.string(), z.unknown()).optional(),
});
export type TimeseriesPoint = z.infer<typeof TimeseriesPointSchema>;

export const TableColumnSchema = z.object({
	key: z.string(),
	label: z.string(),
	dataType: z
		.enum([
			"string",
			"number",
			"integer",
			"currency",
			"date",
			"time",
			"rank_delta",
		])
		.optional(),
});
export type TableColumn = z.infer<typeof TableColumnSchema>;

export const TimeseriesSeriesSchema = z.object({
	seriesId: z.string(),
	label: z.string(),
	meta: z.record(z.string(), z.unknown()).optional(),
	points: z.array(TimeseriesPointSchema),
});
export type TimeseriesSeries = z.infer<typeof TimeseriesSeriesSchema>;

export const FunnelStageSchema = z.object({
	stageId: z.string(),
	label: z.string(),
	value: z.number(),
	conversionRate: z.number().optional(),
	comparison: z.object({
		previousValue: z.number(),
		valueDelta: z.object({ absolute: z.number(), percent: z.number() }),
		previousConversionRate: z.number().optional(),
	}).optional(),
});
export type FunnelStage = z.infer<typeof FunnelStageSchema>;

// --------------- Named result schemas ---------------

export const TimeseriesResultSchema = z.object({
	kind: z.literal("timeseries"),
	points: z.array(TimeseriesPointSchema),
});
export type TimeseriesResult = z.infer<typeof TimeseriesResultSchema>;

export const MultiTimeseriesResultSchema = z.object({
	kind: z.literal("multi_timeseries"),
	series: z.array(TimeseriesSeriesSchema),
});
export type MultiTimeseriesResult = z.infer<typeof MultiTimeseriesResultSchema>;

export const TableResultSchema = z.object({
	kind: z.literal("table"),
	columns: z.array(TableColumnSchema),
	rows: z.array(z.array(MetricValueSchema)),
	totalRows: z.number().optional(),
});
export type TableResult = z.infer<typeof TableResultSchema>;

export const ScalarResultSchema = z.object({
	kind: z.literal("scalar"),
	value: MetricValueSchema,
	unit: z.string().optional(),
});
export type ScalarResult = z.infer<typeof ScalarResultSchema>;

export const FunnelResultSchema = z.object({
	kind: z.literal("funnel"),
	stages: z.array(FunnelStageSchema),
});
export type FunnelResult = z.infer<typeof FunnelResultSchema>;

export const MetricResultSchema = z.discriminatedUnion("kind", [
	TimeseriesResultSchema,
	MultiTimeseriesResultSchema,
	TableResultSchema,
	ScalarResultSchema,
	FunnelResultSchema,
]);
export type MetricResult = z.infer<typeof MetricResultSchema>;

// --------------- Paged result (shared between backend routes and frontend stores) ---------------

export type PagedResult<T> = {
	rows: T[];
	total: number;
	page: number;
	pageSize: number;
};

// --------------- Metric catalog (single source of truth) ---------------

export type MetricResultKind = MetricResult["kind"];

export const METRIC_CATALOG = {
	// Orders / Revenue
	revenue: { kind: "timeseries", category: "orders" },
	order_count: { kind: "timeseries", category: "orders" },
	average_order_value: { kind: "timeseries", category: "orders" },
	items_sold: { kind: "table", category: "orders" },
	top_customers: { kind: "table", category: "orders" },
	// Website Traffic
	session_count: { kind: "timeseries", category: "traffic" },
	unique_visitors: { kind: "timeseries", category: "traffic" },
	avg_session_duration: { kind: "scalar", category: "traffic" },
	bounce_rate: { kind: "scalar", category: "traffic" },
	pages_per_session: { kind: "scalar", category: "traffic" },
	// Website Pages
	page_performance: { kind: "table", category: "pages" },
	top_landing_pages: { kind: "table", category: "pages" },
	top_exit_pages: { kind: "table", category: "pages" },
	// Website Marketing
	referral_breakdown: { kind: "multi_timeseries", category: "marketing" },
	utm_campaign_performance: { kind: "table", category: "marketing" },
	short_url_clicks: { kind: "timeseries", category: "marketing" },
	short_url_performance: { kind: "table", category: "marketing" },
	// Website Conversion
	website_conversion_funnel: { kind: "funnel", category: "conversion" },
	visit_to_order_rate: { kind: "scalar", category: "conversion" },
	// Website Customer Insights
	new_vs_returning: { kind: "multi_timeseries", category: "customers" },
	peak_activity: { kind: "table", category: "customers" },
	customer_journey_time: { kind: "scalar", category: "customers" },
	// Website insights (franchise-scoped)
	traffic_sources: { kind: "table", category: "marketing" },
	mobile_desktop_split: { kind: "table", category: "traffic" },
	peak_traffic_hours: { kind: "table", category: "traffic" },
	blast_to_site_followup: { kind: "table", category: "marketing" },
	item_page_to_order_rate: { kind: "scalar", category: "conversion" },
	// Personal Marketer
	promo_messages: { kind: "table", category: "marketing" },
	// Events / Health
	fleet_health:    { kind: "table",            category: "events" },
	event_histogram: { kind: "multi_timeseries", category: "events" },
} as const satisfies Record<
	string,
	{ kind: MetricResultKind; category: string }
>;

// --------------- Derived types ---------------

export type MetricId = keyof typeof METRIC_CATALOG;

const metricIds = Object.keys(METRIC_CATALOG) as [MetricId, ...MetricId[]];
export const MetricIdSchema = z.enum(metricIds);

export type MetricCategory = (typeof METRIC_CATALOG)[MetricId]["category"];

export type MetricKindFor<M extends MetricId> =
	(typeof METRIC_CATALOG)[M]["kind"];

export type MetricResultFor<M extends MetricId> = Extract<
	MetricResult,
	{ kind: MetricKindFor<M> }
>;

// --------------- Request schema ---------------

export const GroupSizeSchema = z
	.enum(["hour", "four_hour", "day", "week", "month"])
	.default("day");
export type GroupSize = z.infer<typeof GroupSizeSchema>;

export const MetricComparisonModeSchema = z
	.enum(["none", "previous_period"])
	.default("none");
export type MetricComparisonMode = z.infer<typeof MetricComparisonModeSchema>;

export const MetricRequestSchema = z.object({
	metricId: MetricIdSchema,
	franchiseId: z.union([z.string(), z.number()]).optional(),
	locationId: z.array(z.union([z.string(), z.number()])).optional(),
	deviceId: z.string().optional(),
	/** Optional Personal Marketer filter for one strategy id/key. */
	strategyId: z.string().optional(),
	startDate: z.iso.datetime(),
	endDate: z.iso.datetime(),
	windowWidth: z.number().default(1920),
	groupSize: GroupSizeSchema,
	comparison: MetricComparisonModeSchema,
	timezone: z.string().default("UTC"),
	page: z.number().int().min(1).default(1),
	pageSize: z.number().int().min(1).max(500).default(50),
	/** Optional filters for event_histogram. */
	severity: z.array(z.enum(["debug", "info", "warn", "error"])).optional(),
	source: z.array(SourceSchema).optional(),
});
export type MetricRequest = z.infer<typeof MetricRequestSchema>;

export type PagedResult<T> = {
	rows: T[];
	total: number;
	page: number;
	pageSize: number;
};

// --------------- Response envelope ---------------

export const MetricResponseMetaSchema = z.object({
	startDate: z.string(),
	endDate: z.string(),
	groupSize: GroupSizeSchema,
});
export type MetricResponseMeta = z.infer<typeof MetricResponseMetaSchema>;

export const MetricComparisonSchema = z.object({
	mode: z.literal("previous_period"),
	previous: z.record(z.string(), z.unknown()),
	delta: z.object({
		absolute: z.number(),
		percent: z.number(),
	}),
});
export type MetricComparison = z.infer<typeof MetricComparisonSchema>;

export const MetricResponseSchema = z.object({
	metricId: MetricIdSchema,
	meta: MetricResponseMetaSchema,
	result: MetricResultSchema,
	comparison: MetricComparisonSchema.optional(),
});
export type MetricResponse = z.infer<typeof MetricResponseSchema>;
