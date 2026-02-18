import { z } from "zod";

export const ReceiptConfigSchema = z.object({
	global: z
		.object({
			font_family: z
				.enum(["sans-serif", "serif", "monospace"])
				.default("sans-serif"),
			base_font_size: z.enum(["small", "medium", "large"]).default("medium"),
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
	servings_per_item: z.number().optional(),
	is_base: z.boolean().optional(),
	price_per_serving: z.number().optional(),
	franchise_id: z.number().optional(),
	component_type_id: z.number(),
	serving_weight: z.number().optional(),
	name: z.string().default(""),
	item_id: z.number().optional(),
	quantity_servings: z.number(),
	upcharge: z.number().optional(),
	rule_id: z.number().optional(),
});

export const OrderItemSchema = z.object({
	item_id: z.number(),
	name: z.string(),
	quantity: z.number(),
	price: z.number(),
	order_item_id: z.number().optional(),
	category_id: z.number().optional(),
	category_name: z.string().optional(),
	is_catering: z.boolean().optional(),
	components: z.array(OrderComponentSchema).optional(),
	selections: z.array(RuleSelectionSchema).optional(),
	comments: z.string().optional(),
});

export const CustomerSchema = z.object({
	customer_id: z.number().optional(),
	first_name: z.string(),
	last_name: z.string(),
	phone: z.string(),
	email: z.string().optional(),
	allow_marketing: z.boolean().optional(),
});

export enum ChargeStatus {
	Pending = 1,
	Paid = 2,
}

export const ChargeSchema = z.object({
	id: z.number(),
	order_id: z.number().optional(), // not necessary on the client side
	total: z.number(),
	subtotal: z.number(),
	tax: z.number(),
	tip: z.number().optional(),
	discount: z.number().optional(),
	service_fee: z.number().optional(),
	charge_id: z.string().optional(),
	charge_status: z.nativeEnum(ChargeStatus),
	created_at: z.coerce.date().optional(),
});

export const OrderSchema = z.object({
	order_id: z.number(),
	customer: CustomerSchema,
	location_id: z.number(),
	method_id: z.number(),
	type_id: z.number(),
	time_placed: z.coerce.date(),
	time_requested: z.coerce.date().optional(),
	items: z.array(OrderItemSchema),
	order_status: z.number(),
	promo_code: z.string().optional(),
	charges: z.array(ChargeSchema),
	subtotal: z.number(),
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
