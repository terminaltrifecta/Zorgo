import { randomBytes } from "crypto";
import { z } from "zod";
import type { Order } from "../../universal";
import { getBackendPostgresPool } from "../postgresPool";
import { createBackendSupabase } from "../supabase";
import { SMS_CHAR_LIMIT } from "./config";

const supabase = createBackendSupabase("zorgo-backend-messaging");

const BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function generateSlug(length = 7): string {
	const bytes = randomBytes(length);
	let out = "";
	for (let i = 0; i < length; i++) {
		out += BASE62[bytes[i] % BASE62.length];
	}
	return out;
}

const CreateOutboundRowSchema = z.object({
	outbound_message_id: z.uuid(),
	shortened_url_id: z.uuid(),
});

/**
 * Atomically inserts an `outbound_messages` row and a `shortened_urls` row, then
 * links the outbound row to the short URL (single Postgres transaction).
 */
export async function createShortUrl(params: {
	runId: string;
	customerId: number;
	franchiseId: number;
	locationId: number;
	phoneNumber: string;
	strategyId: string;
	strategyVariantId: string | null;
	usedFallback: boolean;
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

	const status = params.dryRun ? "dry_run" : "scheduled";
	const phone = String(params.phoneNumber);
	const cartJson = params.cartData;
	const recommendationJson = params.recommendationMetadata;

	const pool = getBackendPostgresPool();
	const client = await pool.connect();

	try {
		await client.query("BEGIN");

		// creates outbound message
		const outboundMessageResponse = await client.query<{ id: string }>(
			`
			INSERT INTO public.outbound_messages (
			run_id, franchise_id, customer_id, location_id, channel, status, strategy_id,
			strategy_variant_id, used_fallback, scheduled_for,
			sent_at, recipient_address, rendered_text, recommendation_metadata
			) VALUES ($1, $2, $3, $4, 'sms', $5, $6, $7, $8, NULL, $9, $10, $11, $12::jsonb)
			RETURNING id
			`,
			[
				params.runId,
				params.franchiseId,
				params.customerId,
				params.locationId,
				status,
				params.strategyId,
				params.strategyVariantId,
				params.usedFallback,
				params.sentAt.toISOString(),
				phone,
				params.renderedText,
				recommendationJson,
			],
		);

		const outboundId = outboundMessageResponse.rows[0]?.id;
		if (!outboundId) {
			throw new Error("outbound_messages insert returned no id");
		}

		// creates shortened url
		const shortUrlResponse = await client.query<{ id: string }>(
			`
			INSERT INTO public.shortened_urls (
          	slug, run_id, outbound_message_id, order_id, cart_data,
          	promotion_id, expires_at, is_active, metadata
        	) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, true, $8::jsonb)
        	RETURNING id
			`,
			[
				slug,
				params.runId,
				outboundId,
				params.orderId,
				cartJson,
				params.promotionId,
				params.expiresAt.toISOString(),
				{
					// optional place to add misc metadata
					createdBy: "sms_worker" as const,
					dryRun: params.dryRun,
					runId: params.runId,
				},
			],
		);

		const shortId = shortUrlResponse.rows[0]?.id;
		if (!shortId) {
			throw new Error("shortened_urls insert returned no id");
		}

		// links outbound message to shortened url
		await client.query(
			`
			UPDATE public.outbound_messages
       		SET shortened_url_id = $1, updated_at = now()
       		WHERE id = $2
			`,
			[shortId, outboundId],
		);

		await client.query("COMMIT");

		const parsed = CreateOutboundRowSchema.parse({
			outbound_message_id: outboundId,
			shortened_url_id: shortId,
		});

		const shortUrl = `${baseUrl}/s/${slug}`;

		return {
			outboundMessageId: parsed.outbound_message_id,
			shortenedUrlId: parsed.shortened_url_id,
			slug,
			shortUrl,
		};
	} catch (err) {
		try {
			console.error("Failed to create short url:", err);
			await client.query("ROLLBACK");
		} catch {
			/* ignore */
		}
		throw err;
	} finally {
		client.release();
	}
}

export function buildSmsText(params: {
	baseText: string;
	shortUrl: string;
}): string {
	const { baseText, shortUrl } = params;

	const trimmedBase = baseText.trim().replace(/\s+/g, " ");
	const suffix = ` Tap to order: ${shortUrl}`;

	const maxBaseLen = Math.max(0, SMS_CHAR_LIMIT - suffix.length);
	const finalBase =
		trimmedBase.length > maxBaseLen
			? trimmedBase.slice(0, maxBaseLen).trimEnd()
			: trimmedBase;

	return `${finalBase}${suffix}`.trim();
}
