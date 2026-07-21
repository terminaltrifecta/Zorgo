import { z } from "zod";
import { build } from "../define";

// orderId lets extractOrderId lift these onto the order's timeline.
export const integration = build("integration", {
	pushed: z.object({
		orderId: z.number(),
		provider: z.string(),
		externalId: z.string(),
	}),
	failed: z.object({
		orderId: z.number(),
		provider: z.string(),
		reason: z.string(),
	}),
});
