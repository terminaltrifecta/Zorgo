import { z } from "zod";

// Zorgo domain events — used for agent skill routing (trigger.events).
// These IDs use dot notation and are NOT the same as interactions.event_name
// (which uses underscores for analytics: order_placed, order_completed, etc.).
export const ZorgoEventNameSchema = z.enum([
	"order.placed",
	"order.completed",
	"agent.test",
	"inventory.ingredient_added",
	"inventory.component_added",
	"inventory.stock_changed",
	"catering_order.requested",
	"catering_order.confirmed",
	"catering_order.charge_failed",
]);
export type ZorgoEventName = z.infer<typeof ZorgoEventNameSchema>;

export const ZORGO_EVENT_REGISTRY = {
	"order.placed": {
		description: "Fired when a new order is inserted into the database",
		payloadSchema: z.object({
			order_id: z.number(),
			location_id: z.union([z.number(), z.string()]).optional(),
			customer_id: z.string().optional(),
			anonymous_id: z.string().optional(),
		}),
	},
	"order.completed": {
		description:
			"Fired when an order is fully paid (card via Stripe webhook or cash charge)",
		payloadSchema: z.object({
			order_id: z.number(),
			payment_method: z.enum(["card", "cash"]),
			customer_id: z.string().optional(),
			anonymous_id: z.string().optional(),
		}),
	},
	"agent.test": {
		description:
			"Manual or automated test event for agent_service skill wiring (dev/staging)",
		payloadSchema: z.object({
			note: z.string().optional(),
		}),
	},
	"inventory.ingredient_added": {
		description:
			"Fired when a new location_ingredient is created, prompts unit setup",
		payloadSchema: z.object({
			location_ingredient_id: z.number(),
			ingredient_name: z.string(),
			location_id: z.number(),
		}),
	},
	"inventory.component_added": {
		description:
			"Fired when a non-prepped location_component is created, prompts packaging unit setup",
		payloadSchema: z.object({
			location_component_id: z.number(),
			component_name: z.string(),
			location_id: z.number(),
		}),
	},
	"inventory.stock_changed": {
		description:
			"Fired whenever stock changes at a location (order deduction, manual correction, restock)",
		payloadSchema: z.object({
			location_id: z.number(),
		}),
	},
	"catering_order.requested": {
		description: "Fired when a catering order is requested by a customer",
		payloadSchema: z.object({
			order_id: z.number(),
			location_id: z.number().optional(),
			franchise_id: z.number(),
		}),
	},
	"catering_order.confirmed": {
		description: "Fired when a catering order is confirmed by staff and the off-session charge succeeds",
		payloadSchema: z.object({
			order_id: z.number(),
			location_id: z.number().optional(),
			franchise_id: z.number(),
		}),
	},
	"catering_order.charge_failed": {
		description: "Fired when the off-session charge attempt on a confirmed catering order fails; order is reverted to staging",
		payloadSchema: z.object({
			order_id: z.number(),
			location_id: z.number().optional(),
			franchise_id: z.number(),
			charge_id: z.number(),
		}),
	},
} as const satisfies Record<
	ZorgoEventName,
	{ description: string; payloadSchema: z.ZodType }
>;

export const EmitZorgoEventBodySchema = z.object({
	eventName: ZorgoEventNameSchema,
	franchiseId: z.number(),
	locationId: z.number().optional(),
	payload: z.record(z.string(), z.unknown()).default({}),
});
export type EmitZorgoEventBody = z.infer<typeof EmitZorgoEventBodySchema>;
