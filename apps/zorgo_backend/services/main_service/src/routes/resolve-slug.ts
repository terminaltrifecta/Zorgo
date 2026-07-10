import { Hono } from "hono";
import { z } from "zod";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "@zorgo/backend";
import { website } from "@zorgo/backend/log";
import { ShortenedUrlMetadataSchema } from "@zorgo/universal";
import { event } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const ParamsSchema = z.object({ slug: z.string().min(6).max(32) });

const SlugRowSchema = z.object({
	cart_data: z.unknown().nullable(),
	promotion_id: z.number().int().nullable(),
	is_active: z.boolean().nullable(),
	expires_at: z.string(),
	metadata: z.unknown().nullable(),
	run_id: z.string().uuid().nullable(),
	outbound_message_id: z.string().uuid().nullable(),
	outbound_messages: z
		.object({
			strategy_id: z.string().nullable(),
			strategy_variant_id: z.string().nullable(),
		})
		.nullable(),
});

app.get("/:slug", async (c) => {
	const { slug } = ParamsSchema.parse({ slug: c.req.param("slug") });
	const rawReferrer =
		(c.req.header("referer") as string | undefined) ??
		(c.req.header("referrer") as string | undefined);

	const { data, error } = await supabase
		.from("shortened_urls")
		.select(
			"cart_data, promotion_id, is_active, expires_at, metadata, run_id, outbound_message_id, outbound_messages(strategy_id, strategy_variant_id)",
		)
		.eq("slug", slug)
		.eq("is_active", true)
		.single();

	if (error || !data) return c.json({ ok: false, error: "Not found" }, 404);

	const row = SlugRowSchema.parse(data);

	if (new Date(row.expires_at) < new Date()) {
		return c.json({ ok: false, error: "Link expired" }, 410);
	}

	const metadata = ShortenedUrlMetadataSchema.parse(row.metadata ?? {});
	const strategyId = row.outbound_messages?.strategy_id ?? undefined;
	const strategyVariantId = row.outbound_messages?.strategy_variant_id ?? undefined;

	const eventBase = {
		slug,
		run_id: row.run_id ?? undefined,
		outbound_message_id: row.outbound_message_id ?? undefined,
		strategy_id: strategyId,
		strategy_variant_id: strategyVariantId,
	};
	const tags = { franchise_id: undefined as string | undefined };

	event.info(website.short_url_clicked, {
		...eventBase,
		referrer: rawReferrer,
		dry_run: metadata.dryRun,
	});

	if (row.run_id || row.outbound_message_id) {
		trackServerInteraction(supabase, "marketing_message_clicked", "marketer", eventBase, tags);
	}

	return c.json({ ok: true, cart_data: row.cart_data, promotion_id: row.promotion_id });
});

export default app;
