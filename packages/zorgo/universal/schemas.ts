import { z } from "zod";

// Stage-timing breakdown for a print job, reported on print_failed/print_succeeded
// events. Fields default to null (stage not reached) — PrintTimingsSchema.parse({})
// is the canonical "empty" value used at job creation.
export const PrintTimingsSchema = z.object({
	settle_ms: z.number().nullable().default(null),
	interaction_wait_ms: z.number().nullable().default(null),
	capture_ms: z.number().nullable().default(null),
	print_ms: z.number().nullable().default(null),
});
export type PrintTimings = z.infer<typeof PrintTimingsSchema>;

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
			show_subtotal: z.boolean().default(true),
			show_tax: z.boolean().default(true),
			show_service_fee: z.boolean().default(false),
			show_tip: z.boolean().default(true),
			show_suggested_tips: z.boolean().default(false),
			/** Guest / cardholder copy: suggested tips with mark boxes, custom tip & total write-in lines, and signature agreement. */
			show_customer_signature: z.boolean().default(false),
			show_grand_total: z.boolean().default(true),
			total_line_label: z.string().max(24).default("Total"),
			suggested_tip_percentages: z
				.array(z.number().min(0).max(1))
				.default([0.2, 0.15, 0.1]),
			custom_message: z.string().max(200).optional().default(""),
			customer_signature_agreement: z
				.string()
				.max(300)
				.default(
					"I agree to pay the above amount per the cardholder and/or merchant agreement",
				),
		})
		.prefault({}),
});

export const ReceiptType = z.enum(["kitchen", "merchant", "customer"]);

export const ReceiptSchema = z.object({
	id: z.uuid().optional(),
	franchise_id: z.number().default(-1),
	type: ReceiptType.default("kitchen"), // shown in dropdown
	config: ReceiptConfigSchema.prefault({}),
});

export type ReceiptConfig = z.infer<typeof ReceiptConfigSchema>;

export type Receipt = z.infer<typeof ReceiptSchema>;

// =================================================================
// Portions — dividing one item so modifications apply to part of it
// =================================================================

/**
 * A portion coordinate: `"<index>/<divisions>"`, 1-indexed and positional.
 * `"1/2"` is the first of two sections — never "one half of coverage". Coverage
 * of more than one section is expressed as more than one row, and each row's
 * money and mass is that section's share.
 */
export const PortionSchema = z
	.string()
	.regex(/^[1-9][0-9]?\/[1-9][0-9]?$/, 'portion must look like "1/2"')
	.refine((p) => {
		const [index, divisions] = p.split("/").map(Number) as [number, number];
		return index <= divisions;
	}, "portion index cannot exceed its divisions");

/**
 * How the section picker draws itself. Closed set — each value needs a renderer,
 * so adding one is a code change (and an `alter type portion_geometry add value`).
 *
 * Section order is fixed per geometry, and consecutive indices must be spatially
 * adjacent so any divisor of the division count partitions cleanly (sections 1–3
 * of 6 are exactly section 1 of 2). Without that, switching a customer from
 * sixths to halves has no defined answer.
 *
 * - `radial` — contiguous arcs from 12 o'clock, counter-clockwise
 * - `grid`   — column-major: down the left column, then the next column
 * - `linear` — one end to the other
 * - `count`  — equal shares of a countable quantity, no geometry
 */
export const PortionGeometrySchema = z.enum(["radial", "grid", "linear", "count"]);

export type PortionGeometry = z.infer<typeof PortionGeometrySchema>;

/** A row of `portion_schemes` — a franchise-owned, franchise-named menu entity. */
export const PortionSchemeSchema = z
	.object({
		id: z.number(),
		franchise_id: z.number(),
		geometry: PortionGeometrySchema,
		name: z.string().min(1),
		min_divisions: z.number().int().min(1).default(1),
		max_divisions: z.number().int().min(1).max(12),
	})
	.check((ctx) => {
		const s = ctx.value;
		if (s.max_divisions < s.min_divisions) {
			ctx.issues.push({
				code: "custom",
				input: s,
				path: ["max_divisions"],
				message: "max_divisions must be >= min_divisions",
			});
		}
	});

export type PortionScheme = z.infer<typeof PortionSchemeSchema>;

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
	/** Which section of the item this applies to. Absent = the whole item. */
	portion: PortionSchema.nullish(),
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
	/** Which section this component covers. Absent = the whole item. */
	portion: PortionSchema.nullish(),
});

export const OrderItemSchema = z.object({
	item_id: z.number(),
	name: z.string(),
	/** locale -> translated name, set by attachOrderTranslations (PROJ-13). */
	name_translations: z.record(z.string(), z.string()).nullish(),
	quantity: z.number(),
	price: z.number(),
	order_item_id: z.number().nullish(),
	status: z.enum(["removed", "modified"]).nullish(),
	category_id: z.number().nullish(),
	category_name: z.string().nullish(),
	is_catering: z.boolean().nullish(),
	per_person: z.boolean().nullish(),
	components: z.array(OrderComponentSchema).nullish(),
	selections: z.array(RuleSelectionSchema).nullish(),
	comments: z.string().nullish(),
});

export const CustomerSchema = z.object({
	customer_id: z.number().optional(),
	phone: z.string(),
	first_name: z.string(),
	last_name: z.string().nullish(),
	email: z.string().nullish(),
	allow_marketing: z.boolean().default(false),
});

export const CustomerCreateSchema = z.object({
	first_name: z.string().min(2, "Enter at least 2 characters"),
	last_name: z.string().min(2, "Enter at least 2 characters"),
	phone: z.string().regex(/^\d{10}$/, "Enter a 10-digit phone number"),
	email: z.email().optional().or(z.literal("")),
	allow_marketing: z.boolean().optional().default(false),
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
	delivery_fee: z.number().nullish(),
	charge_id: z.string().nullish(),
	charge_status: z.number().nullish(),
	created_at: z.coerce.date().nullish(),
	setup_intent_id: z.string().nullish(),
	payment_method_id: z.string().nullish(),
	stripe_customer_id: z.string().nullish(),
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
	order_code: z.string().optional(),
	promo_code: z.string().nullish(),
	charges: z.array(ChargeSchema),
	subtotal: z.number().nullish(),
	delivery_address: z.string().optional(),
	delivery_fee: z.number().nullish(),
	delivery_lat: z.number().nullish(),
	delivery_lng: z.number().nullish(),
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
// Metrics and backend
// =================================================================
export * from "./metricSchemas";
export * from "./schemas/deviceSettingsSchemas";
export * from "./schemas/userSettingsSchema";

// ===== TABLE LAYOUT =====

export const TableSchema = z.object({
	location_id: z.number(),
	table_number: z.number(),
	label: z.string().nullish(),
	capacity: z.number(),
	shape: z.enum(["rect", "round"]),
	reservable: z.boolean(),
	x: z.number(),
	y: z.number(),
	w: z.number(),
	h: z.number(),
});

export const MonthlyReportReturnSchema = z.object({
	salesCount: z.number().int().nonnegative(),
	grossRevenue: z.number().int().nonnegative(),
	totalRevenue: z.number().int().nonnegative(),
	totalRefunds: z.number().int().nonnegative(),
	totalDiscounts: z.number().int().nonnegative(),
	totalTips: z.number().int().nonnegative(),
	netRevenue: z.number().int(),
})

export type MonthlyReportData = z.infer<typeof MonthlyReportReturnSchema> & {
	month: number; // 0-indexed
	year: number;
	locationName?: string;
}




export type Table = z.infer<typeof TableSchema> & { available?: boolean };

// =================================================================
// Device Settings — POS
// =================================================================

export const PosSettingsSchema = z.object({
	/**
	 * When true, dine-in orders must have a table assigned before checkout.
	 * The operator can assign the table at any point during the order; if
	 * still unset when Continue is tapped, table selection is forced.
	 */
	requireTableForDineIn: z.boolean().default(false),
});

export type PosSettings = z.infer<typeof PosSettingsSchema>;
