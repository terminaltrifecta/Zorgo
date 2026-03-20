import express from "express";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "../../lib/trackInteraction";

const router = express.Router();

/**
 * GET /s/:slug
 *
 * Resolves a shortened URL slug and returns the pre-serialized cart data.
 * Protected by authMiddleware (requires X-Zorgo-Api-Key or JWT).
 */
router.get("/:slug", async (req, res) => {
	try {
		const { slug } = req.params;

		if (!slug || slug.length < 6) {
			res.status(400).json({ ok: false, error: "Invalid slug" });
			return;
		}

		const { data, error } = await supabase
			.from("shortened_urls")
			.select("cart_data, promotion_id, is_active, expires_at, metadata")
			.eq("slug", slug)
			.eq("is_active", true)
			.single();

		if (error || !data) {
			res.status(404).json({ ok: false, error: "Not found" });
			return;
		}

		if (new Date(data.expires_at) < new Date()) {
			res.status(410).json({ ok: false, error: "Link expired" });
			return;
		}

		const slugMeta = data.metadata as Record<string, unknown> | null;
		trackServerInteraction(
			supabase,
			"short_url_click",
			"website",
			{ slug, referrer: req.headers.referer || req.headers.referrer || undefined },
			{
				franchise_id: slugMeta?.franchise_id ? String(slugMeta.franchise_id) : undefined,
				location_id: slugMeta?.location_id as string | number | undefined,
			},
		);

		res.json({
			ok: true,
			cart_data: data.cart_data,
			promotion_id: data.promotion_id,
		});
	} catch (err: any) {
		console.error("[RESOLVE_SLUG] Error:", err);
		res.status(500).json({ ok: false, error: err?.message ?? String(err) });
	}
});

export default router;
