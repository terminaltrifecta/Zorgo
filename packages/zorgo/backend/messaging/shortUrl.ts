import { randomBytes } from "crypto";
import { z } from "zod";
import type { Order } from "../../universal";
import { createBackendSupabase } from "../supabase";
import { SMS_CHAR_LIMIT } from "./config";

const supabase = createBackendSupabase("zorgo-backend-messaging");

const BASE62 =
	"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function generateSlug(length = 7): string {
	const bytes = randomBytes(length);
	let out = "";
	for (let i = 0; i < length; i++) {
		out += BASE62[bytes[i] % BASE62.length];
	}
	return out;
}

const RpcResultSchema = z.object({
	outbound_message_id: z.string().uuid(),
	shortened_url_id: z.string().uuid(),
});

/**
 * Atomically inserts an `outbound_messages` row + a `shortened_urls` row
 * via the create_outbound_message_and_short_url RPC, returning the new
 * outbound message id, short URL id, slug, and the public short URL.
 */
export async function createShortUrl(params: {
	runId: string;
	customerId: number;
	franchiseId: number;
	phoneNumber: string;
	strategyId: string;
	strategyVariantId: string | null;
	usedFallback: boolean;
	aiRefinement: { model: string; promptVersion: string } | null;
	promotionId: number | null;
	orderId: number | null;
	cartData: Order | null;
	expiresAt: Date;
	sentAt: Date;
	dryRun: boolean;
	renderedText: string;
	recommendationMetadata?: Record<string, unknown> | null;
}): Promise<{
	outboundMessageId: string;
	shortenedUrlId: string;
	slug: string;
	shortUrl: string;
}> {
	const { data: franchiseData } = await supabase
		.from("franchises")
		.select("*")
		.eq("franchise_id", params.franchiseId)
		.single();

	const baseUrl = franchiseData?.site_url;
	if (!baseUrl) {
		throw new Error("Franchise site URL not found, cannot send url");
	}

	let slug = generateSlug(7);
	for (let attempt = 0; attempt < 3; attempt++) {
		const { data: existing } = await supabase
			.from("shortened_urls")
			.select("id")
			.eq("slug", slug)
			.limit(1);
		if (!existing?.length) break;
		slug = generateSlug(7);
	}

	const shortUrlMetadata = {
		createdBy: "sms_worker" as const,
		dryRun: params.dryRun,
		runId: params.runId,
	};

	const { data, error } = await supabase.rpc(
		"create_outbound_message_and_short_url",
		{
			run_id: params.runId,
			franchise_id: params.franchiseId,
			customer_id: params.customerId,
			channel: "sms",
			strategy_id: params.strategyId,
			phone_number: params.phoneNumber,
			promotion_id: params.promotionId,
			order_id: params.orderId,
			cart_data: params.cartData,
			slug,
			expires_at: params.expiresAt.toISOString(),
			sent_at: params.sentAt.toISOString(),
			dry_run: params.dryRun,
			rendered_text: params.renderedText,
			strategy_variant_id: params.strategyVariantId,
			used_fallback: params.usedFallback,
			ai_refinement: params.aiRefinement,
			recommendation_metadata: params.recommendationMetadata ?? null,
			short_url_metadata: shortUrlMetadata,
		},
	);

	if (error) {
		throw new Error(
			`RPC create_outbound_message_and_short_url failed: ${error.message}`,
		);
	}

	const row = Array.isArray(data) ? data[0] : data;
	const parsed = RpcResultSchema.parse(row);

	const shortUrl = `${baseUrl}/s/${slug}`;

	return {
		outboundMessageId: parsed.outbound_message_id,
		shortenedUrlId: parsed.shortened_url_id,
		slug,
		shortUrl,
	};
}

export function buildSmsText(params: {
	baseText: string;
	shortUrl: string;
}): string {
	const { baseText, shortUrl } = params;

	const trimmedBase = baseText.trim().replace(/\s+/g, " ");
	const suffix = ` ${shortUrl}`.trimStart();

	const maxBaseLen = Math.max(0, SMS_CHAR_LIMIT - suffix.length - 1);
	const finalBase =
		trimmedBase.length > maxBaseLen
			? trimmedBase.slice(0, maxBaseLen).trimEnd()
			: trimmedBase;

	return `${finalBase} ${shortUrl}`.trim();
}
