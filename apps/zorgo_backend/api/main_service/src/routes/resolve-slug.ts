import express from "express";
import { z } from "zod";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "@zorgo/backend";
import {
	ContentVariantSchema,
	ShortenedUrlMetadataSchema,
} from "@zorgo/universal";

const router = express.Router();

const ParamsSchema = z.object({
	slug: z.string().min(6).max(32),
});

const HeadersSchema = z.object({
	referrer: z.string().optional(),
});

/**
 * Subset of `shortened_urls` we read for slug resolution + the joined
 * `outbound_messages` row (so we can grab `strategy_id` and the
 * `content_variant` without duplicating those fields onto the URL
 * metadata).
 */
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
			content_variant: ContentVariantSchema.nullable(),
		})
		.nullable(),
});

/**
 * GET /s/:slug
 *
 * Resolves a shortened URL slug and returns the pre-serialized cart data.
 * Protected by authMiddleware (requires X-Zorgo-Api-Key or JWT).
 */
router.get("/:slug", async (req, res) => {
	try {
		const { slug } = ParamsSchema.parse(req.params);
		const { referrer: rawReferrer } = HeadersSchema.parse({
			referrer:
				(req.headers.referer as string | undefined) ??
				(req.headers.referrer as string | undefined),
		});

		const { data, error } = await supabase
			.from("shortened_urls")
			.select(
				"cart_data, promotion_id, is_active, expires_at, metadata, run_id, outbound_message_id, outbound_messages(strategy_id, content_variant)",
			)
			.eq("slug", slug)
			.eq("is_active", true)
			.single();

		if (error || !data) {
			res.status(404).json({ ok: false, error: "Not found" });
			return;
		}

		const row = SlugRowSchema.parse(data);

		if (new Date(row.expires_at) < new Date()) {
			res.status(410).json({ ok: false, error: "Link expired" });
			return;
		}

		const metadata = ShortenedUrlMetadataSchema.parse(row.metadata ?? {});
		const strategyId = row.outbound_messages?.strategy_id ?? undefined;
		const contentVariantId =
			row.outbound_messages?.content_variant?.id ?? undefined;

		const eventBase = {
			slug,
			run_id: row.run_id ?? undefined,
			outbound_message_id: row.outbound_message_id ?? undefined,
			strategy_id: strategyId,
			content_variant_id: contentVariantId,
		};
		const tags = {
			franchise_id: undefined as string | undefined,
		};

		trackServerInteraction(
			supabase,
			"short_url_click",
			"website",
			{ ...eventBase, referrer: rawReferrer, dry_run: metadata.dryRun },
			tags,
		);

		// Mirror as a dedicated marketer-attribution event when this click
		// can be traced back to an outbound marketer message.
		if (row.run_id || row.outbound_message_id) {
			trackServerInteraction(
				supabase,
				"marketing_message_clicked",
				"marketer",
				eventBase,
				tags,
			);
		}

		res.json({
			ok: true,
			cart_data: row.cart_data,
			promotion_id: row.promotion_id,
		});
	} catch (err: any) {
		console.error("[RESOLVE_SLUG] Error:", err);
		res.status(500).json({ ok: false, error: err?.message ?? String(err) });
	}
});

export default router;
