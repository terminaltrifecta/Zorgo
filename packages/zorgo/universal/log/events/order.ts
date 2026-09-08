import { z } from "zod";
import { actionable, build } from "../define";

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
	rescheduled: z.object({ orderId: z.number(), ...scope, oldTime: z.string(), newTime: z.string() }),
};

// Actionability is not symmetric across the two subtrees — a walk-up order is acted on at
// `placed`/`completed`, a catering order at `requested`/`confirmed`, because that is where
// each one has something to tell a human. Marked after the spread, so the shapes stay shared.
export const order = build("order", {
	...orderShapes,
	placed: actionable(orderShapes.placed),
	paid: actionable(orderShapes.paid),
	completed: actionable(orderShapes.completed),
	canceled: actionable(orderShapes.canceled),
	rescheduled: actionable(orderShapes.rescheduled),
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
		requested: actionable(orderShapes.requested),
		confirmed: actionable(orderShapes.confirmed),
		charge_failed: actionable(
			z.object({ orderId: z.number(), ...scope, chargeId: z.number() }),
		),
	},
});
