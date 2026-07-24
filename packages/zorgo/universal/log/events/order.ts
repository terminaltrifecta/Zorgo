import { z } from "zod";
import { build } from "../define";

export const order = build("order", {
	placed: z.object({
		orderId: z.number(),
		total: z.number(),
		itemCount: z.number().int(),
	}),
	failed: z.object({
		orderId: z.number().nullable(),
		total: z.number(),
		reason: z.string(),
		phase: z.enum(["create", "modify", "refund", "complete", "kitchen_complete"]).optional(),
	}),
	paid: z.object({
		orderId: z.number(),
		paymentMethod: z.string(),
	}),
	requested: z.object({
		orderId: z.number(),
	}),
	confirmed: z.object({
		orderId: z.number(),
		via: z.enum(["pos", "email_link", "dashboard"]),
		userId: z.string().optional(),
		deviceId: z.number().optional(),
	}),
	confirmation_email_sent: z.object({
		orderId: z.number(),
		recipient: z.string(),
	}),
	completed: z.object({
		orderId: z.number(),
	}),
	cancelled: z.object({
		orderId: z.number(),
		reason: z.string().nullable(),
	}),
	realtime_disconnected: z.object({
		status: z.string(),
		location_id: z.number().nullable(),
	}),
});
