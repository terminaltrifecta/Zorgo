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
	// The logger's own two failure modes. Both used to be a bare console.error, which is
	// why nothing could answer "did we drop anything?" without a live log grep. Payloads
	// are strings the logger builds itself, so these can never fail their own safeParse.
	log_invalid_payload: z.object({
		event: z.string(),
		issues: z.string(),
	}),
	log_enqueue_failed: z.object({
		event: z.string(),
		message: z.string(),
	}),
});
