import { z } from "zod";
import { build } from "../define";

export const order = build("order", {
	placed: z.object({
		orderId: z.number(),
		total: z.number(),
		itemCount: z.number().int(),
	}),
});
