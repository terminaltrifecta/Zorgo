import { z } from "zod";
import { build } from "../define";

export const payment = build("payment", {
	captured: z.object({
		orderId: z.number(),
		amount: z.number(),
		method: z.string(),
	}),
	failed: z.object({
		orderId: z.number(),
		amount: z.number(),
		method: z.string(),
		reason: z.string(),
		phase: z.enum([
			"create_payment_intent",
			"retrieve_payment_intent",
			"collect_payment_method",
			"confirm_payment_intent",
			"unexpected",
		]).optional(),
		code: z.string().nullable().optional(),
		decline_code: z.string().nullable().optional(),
		payment_intent_id: z.string().nullable().optional(),
	}),
	refunded: z.object({
		orderId: z.number(),
		amount: z.number(),
		method: z.string(),
	}),
});
