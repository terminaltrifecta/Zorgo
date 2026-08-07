import { z } from "zod";
import { build } from "../define";

// franchiseId is load-bearing, not decoration: agent_service's handleTriggerJob fans a job
// out to *every* franchise on the platform when it is absent. Required here so emit()'s
// safeParse rejects the call instead.
const scope = { franchiseId: z.number(), locationId: z.number() };

// Spread into both `order` and `order.catering` — catering inherits every order action.
const orderShapes = {
	placed: z.object({
		orderId: z.number(),
		...scope,
		total: z.number(),
		itemCount: z.number().int(),
	}),
	requested: z.object({ orderId: z.number(), ...scope }),
	confirmed: z.object({
		orderId: z.number(),
		...scope,
		via: z.enum(["pos", "email_link", "dashboard"]),
		userId: z.string().optional(),
		deviceId: z.number().optional(),
	}),
	paid: z.object({ orderId: z.number(), ...scope, paymentMethod: z.string() }),
	completed: z.object({ orderId: z.number(), ...scope }),
	canceled: z.object({ orderId: z.number(), ...scope, reason: z.string().nullable() }),
};

export const order = build("order", {
	...orderShapes,
	failed: z.object({
		orderId: z.number().nullable(),
		total: z.number(),
		reason: z.string(),
		phase: z.enum(["create", "modify", "refund", "complete", "kitchen_complete"]).optional(),
	}),
	confirmation_email_sent: z.object({
		orderId: z.number(),
		recipient: z.string(),
	}),
	realtime_disconnected: z.object({
		status: z.string(),
		location_id: z.number().nullable(),
	}),
	catering: {
		...orderShapes,
		charge_failed: z.object({ orderId: z.number(), ...scope, chargeId: z.number() }),
	},
});
