import { z } from "zod";
import { build } from "../define";

export const api = build("api", {
	supabase_failed: z.object({
		table: z.string(),
		op: z.string(),
		code: z.string().nullable(),
		message: z.string(),
	}),
	unhandled: z.object({
		message: z.string(),
		where: z.string().nullable(),
	}),
	rate_limited: z.object({
		path: z.string(),
		method: z.string(),
		retryAfterMs: z.number().nullable(),
	}),
	timeout: z.object({
		path: z.string(),
		method: z.string(),
		durationMs: z.number(),
	}),
});
