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
	}),
	refunded: z.object({
		orderId: z.number(),
		amount: z.number(),
		method: z.string(),
	}),
});
