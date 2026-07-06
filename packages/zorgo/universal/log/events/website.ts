import { z } from "zod";
import { build } from "../define";

const UtmSchema = z.object({
	source:   z.string().optional(),
	medium:   z.string().optional(),
	campaign: z.string().optional(),
});

export const website = build("website", {
	session_started: z.object({ landing_page: z.string(), referrer: z.string().optional(), utm: UtmSchema.optional() }),
	session_ended:   z.object({ duration_ms: z.number(), pages_visited: z.number() }),
	page_viewed:     z.object({ path: z.string(), referrer: z.string().optional(), utm: UtmSchema.optional() }),
	page_exited:     z.object({ path: z.string(), duration_ms: z.number() }),
	short_url_clicked: z.object({
		slug: z.string(),
		referrer: z.string().optional(),
		run_id: z.string().uuid().optional(),
		outbound_message_id: z.string().uuid().optional(),
		strategy_id: z.string().optional(),
		strategy_variant_id: z.string().optional(),
		dry_run: z.boolean().optional(),
	}),
});
