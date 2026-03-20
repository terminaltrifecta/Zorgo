import { z } from "zod";

export const ReceiptConfigSchema = z.object({
	global: z
		.object({
			font_family: z
				.enum(["sans-serif", "serif", "monospace"])
				.default("sans-serif"),
			base_font_size: z.enum(["small", "medium", "large"]).default("large"),
			text_alignment: z.enum(["left", "center"]).default("left"),
		})
		.prefault({}),

	header: z
		.object({
			show_logo: z.boolean().default(true), // the logo will be pulled from the database
			show_customer_name: z.boolean().default(true), // name + order source
			show_time_info: z.boolean().default(true), // time placed + due time
			show_order_number: z.boolean().default(true), // order number
			order_number_style: z.enum(["bold", "normal, small"]).default("bold"), // only visible if show_order_number is true
		})
		.prefault({}),

	body: z
		.object({
			show_modifiers: z.boolean().default(true),
			show_item_notes: z.boolean().default(true),
			show_prices: z.boolean().default(true),
			compact_view: z.boolean().default(true), // if true, selections will be listed on the same line as the rule name in a comma separated list
		})
		.prefault({}),

	footer: z
		.object({
			show_tax_breakdown: z.boolean().default(true),
			custom_message: z.string().max(200).optional().default(""),
		})
		.prefault({}),
});

export const ReceiptSchema = z.object({
	id: z.uuid().optional(),
	franchise_id: z.number().default(-1),
	type: z.enum(["kitchen", "customer"]).default("kitchen"), // shown in dropdown
	config: ReceiptConfigSchema.prefault({}),
});

export type ReceiptConfig = z.infer<typeof ReceiptConfigSchema>;

export type Receipt = z.infer<typeof ReceiptSchema>;

// =================================================================
// Order Schema
// =================================================================

export const SelectionSchema = z.object({
	type: z.enum(["item", "component"]),
	id: z.number(),
	quantity: z.number(),
	upcharge: z.number(),
	serving_price: z.number().optional(),
	name: z.string(),
});

export const RuleSelectionSchema = z.object({
	rule_id: z.number(),
	group_name: z.string(),
	selections: z.array(SelectionSchema),
});

export const OrderComponentSchema = z.object({
	id: z.number(),
	servings_per_item: z.number().nullish(),
	is_base: z.boolean().nullish(),
	price_per_serving: z.number().nullish(),
	franchise_id: z.number().nullish(),
	component_type_id: z.number(),
	serving_weight: z.number().nullish(),
	name: z.string().default(""),
	item_id: z.number().nullish(),
	quantity_servings: z.number(),
	upcharge: z.number().nullish(),
	rule_id: z.number().nullish(),
});

export const OrderItemSchema = z.object({
	item_id: z.number(),
	name: z.string(),
	quantity: z.number(),
	price: z.number(),
	order_item_id: z.number().nullish(),
	category_id: z.number().nullish(),
	category_name: z.string().nullish(),
	is_catering: z.boolean().nullish(),
	components: z.array(OrderComponentSchema).nullish(),
	selections: z.array(RuleSelectionSchema).nullish(),
	comments: z.string().nullish(),
});

export const CustomerSchema = z.object({
	customer_id: z.number().nullish(),
	first_name: z.string().nullish(),
	last_name: z.string().nullish(),
	phone: z.string().nullish(),
	email: z.string().nullish(),
	allow_marketing: z.boolean().nullish(),
});

export enum ChargeStatus {
	Pending = 1,
	Paid = 2,
}

export const ChargeSchema = z.object({
	id: z.number(),
	order_id: z.number().nullish(), // not necessary on the client side
	total: z.number(),
	subtotal: z.number(),
	tax: z.number(),
	tip: z.number().nullish(),
	discount: z.number().nullish(),
	service_fee: z.number().nullish(),
	charge_id: z.string().nullish(),
	charge_status: z.number().nullish(),
	created_at: z.coerce.date().nullish(),
});

export const OrderSchema = z.object({
	order_id: z.number(),
	customer: CustomerSchema,
	location_id: z.number(),
	method_id: z.number().nullish(),
	type_id: z.number().nullish(),
	time_placed: z.coerce.date(),
	time_requested: z.coerce.date().nullish(),
	items: z.array(OrderItemSchema),
	order_status: z.number().nullish(),
	promo_code: z.string().nullish(),
	charges: z.array(ChargeSchema),
	subtotal: z.number().nullish(),
});

export type OrderConfig = z.infer<typeof OrderSchema>;

// =================================================================
// Onboarding / Franchise Status
// =================================================================
export const FranchiseStatusSchema = z
	.enum([
		"guest",
		"requested_access",
		"action_required",
		"pending_approval",
		"healthy",
	])
	.default("guest");

export type FranchiseStatus = z.infer<typeof FranchiseStatusSchema>;

export const OnboardingRequestSchema = z.object({
	id: z.string(),
	user_id: z.string(),
	franchise_name: z.string(),
	number_of_locations: z.number(),
	phone: z.string(),
	email: z.string(),
	status: FranchiseStatusSchema,
	metadata: z.record(z.string(), z.unknown()).default({}),
	created_at: z.coerce.date(),
});

export type OnboardingRequest = z.infer<typeof OnboardingRequestSchema>;

// =================================================================
// Telemetry Schemas
// =================================================================

export const InteractionMetadataSchema = z
	.object({
		os: z.string().optional(), // e.g., "Android 11", "iOS", "Windows"
		app_version: z.string().optional(), // e.g., "1.0.4"
		device_model: z.string().optional(), // e.g., "SC-156A"
		browser: z.string().optional(), // e.g., "Chrome", "Safari"
		user_agent: z.string().optional(),
		referrer: z.string().optional(),
	})
	.loose(); // Allows extra keys
export type InteractionMetadata = z.infer<typeof InteractionMetadataSchema>;

// The actual interaction content
export const InteractionContentSchema = z.record(z.string(), z.any());
export type InteractionContent = z.infer<typeof InteractionContentSchema>;

export const InteractionSignatureSchema = z.object({
	project_id: z.string().min(1), // e.g., "kiosk", "website", "pos"
	device_id: z.string().optional(), // From DeviceStore (for shared hardware)
	anonymous_id: z.string().optional(), // From WebsiteCoreStore (for personal browsers)
	session_id: z.string().min(1),
	customer_id: z.string().optional(),
	franchise_id: z.string().optional(), // For scoping interactions to a franchise
	location_id: z.union([z.string(), z.number()]).optional(), // For scoping to a location
});
export type InteractionSignature = z.infer<typeof InteractionSignatureSchema>;

// The sum of it all
export const InteractionSchema = z
	.object({
		event_name: z.string().min(1),
		timestamp: z.iso.datetime(),
		// The properties of the event
		properties: z
			.object({
				metadata: InteractionMetadataSchema.optional(),
				content: InteractionContentSchema.optional(),
			})
			.default({}),
	})
	.extend(InteractionSignatureSchema.shape);

// Export the type for your Zustand stores and Express routes to use
export type Interaction = z.infer<typeof InteractionSchema>;

// =================================================================
// Metrics (interactions-based)
// =================================================================

export const MetricIdSchema = z.enum([
	// System / Device
	"system_errors_count",
	"system_errors_list",
	"device_health",
	// Orders / Revenue
	"revenue",
	"order_count",
	"average_order_value",
	"items_sold",
	"top_customers",
	// Website Traffic
	"session_count",
	"unique_visitors",
	"avg_session_duration",
	"bounce_rate",
	"pages_per_session",
	// Website Page Performance
	"page_performance",
	"top_landing_pages",
	"top_exit_pages",
	// Website Marketing
	"referral_breakdown",
	"utm_campaign_performance",
	"short_url_clicks",
	"short_url_performance",
	// Website Conversion
	"website_conversion_funnel",
	"visit_to_order_rate",
	// Website Customer Insights
	"new_vs_returning",
	"peak_activity",
	"customer_journey_time",
]);
export type MetricId = z.infer<typeof MetricIdSchema>;

export const GroupSizeSchema = z
	.enum(["hour", "day", "week", "month"])
	.default("day");
export type GroupSize = z.infer<typeof GroupSizeSchema>;

export const MetricComparisonModeSchema = z
	.enum(["none", "previous_period"])
	.default("none");
export type MetricComparisonMode = z.infer<typeof MetricComparisonModeSchema>;

export const MetricRequestSchema = z.object({
	metricId: MetricIdSchema,
	franchiseId: z.union([z.string(), z.number()]),
	locationId: z.array(z.union([z.string(), z.number()])).optional(),
	startDate: z.iso.datetime(),
	endDate: z.iso.datetime(),
	windowWidth: z.number().default(1920),
	groupSize: GroupSizeSchema,
	comparison: MetricComparisonModeSchema,
	timezone: z.string().default("UTC"),
	page: z.number().int().min(1).default(1),
	pageSize: z.number().int().min(1).max(500).default(50),
});
export type InteractionsMetricRequest = z.infer<typeof MetricRequestSchema>;

// =================================================================
// Metrics response (normalized envelope)
// =================================================================

export const MetricValueSchema = z.union([
	z.number(),
	z.string(),
	z.boolean(),
	z.null(),
]);
export type MetricValue = z.infer<typeof MetricValueSchema>;

export const MetricTimeseriesPointSchema = z.object({
	bucket: z.string(),
	value: z.number(),
});
export type MetricTimeseriesPoint = z.infer<typeof MetricTimeseriesPointSchema>;

export const MetricTableColumnSchema = z.object({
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
export type MetricTableColumn = z.infer<typeof MetricTableColumnSchema>;

export const MetricTableRowSchema = z.array(MetricValueSchema);
export type MetricTableRow = z.infer<typeof MetricTableRowSchema>;

export const MetricMultiTimeseriesSeriesSchema = z.object({
	seriesId: z.string(),
	label: z.string(),
	meta: z.record(z.string(), z.unknown()).optional(),
	points: z.array(MetricTimeseriesPointSchema),
});
export type MetricMultiTimeseriesSeries = z.infer<
	typeof MetricMultiTimeseriesSeriesSchema
>;

export const MetricFunnelStageComparisonSchema = z.object({
	previousValue: z.number(),
	valueDelta: z.object({ absolute: z.number(), percent: z.number() }),
	previousConversionRate: z.number().optional(),
});

export const MetricFunnelStageSchema = z.object({
	stageId: z.string(),
	label: z.string(),
	value: z.number(),
	conversionRate: z.number().optional(),
	comparison: MetricFunnelStageComparisonSchema.optional(),
});
export type MetricFunnelStage = z.infer<typeof MetricFunnelStageSchema>;

export const MetricResultSchema = z.discriminatedUnion("kind", [
	z.object({
		kind: z.literal("timeseries"),
		points: z.array(MetricTimeseriesPointSchema),
	}),
	z.object({
		kind: z.literal("multi_timeseries"),
		series: z.array(MetricMultiTimeseriesSeriesSchema),
	}),
	z.object({
		kind: z.literal("table"),
		columns: z.array(MetricTableColumnSchema),
		rows: z.array(MetricTableRowSchema),
		totalRows: z.number().optional(),
	}),
	z.object({
		kind: z.literal("scalar"),
		value: MetricValueSchema,
		unit: z.string().optional(),
	}),
	z.object({
		kind: z.literal("funnel"),
		stages: z.array(MetricFunnelStageSchema),
	}),
]);
export type MetricResult = z.infer<typeof MetricResultSchema>;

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
