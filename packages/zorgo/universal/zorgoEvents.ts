import { z } from "zod";

// Zorgo domain events — used for agent skill routing (trigger.events).
// These IDs use dot notation and are NOT the same as interactions.event_name
// (which uses underscores for analytics: order_placed, order_completed, etc.).
export const ZorgoEventNameSchema = z.enum([
	"order.placed",
	"order.completed",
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
} as const satisfies Record<
	ZorgoEventName,
	{ description: string; payloadSchema: z.ZodType }
>;

export const EmitZorgoEventBodySchema = z.object({
	eventName: ZorgoEventNameSchema,
	franchiseId: z.number(),
	payload: z.record(z.string(), z.unknown()).default({}),
});
export type EmitZorgoEventBody = z.infer<typeof EmitZorgoEventBodySchema>;
