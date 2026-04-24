import { randomBytes } from "crypto";
import { z } from "zod";
import type { ShortUrlDestination, ContentVariant } from "../../universal";
import { OrderSchema } from "../../universal";
import { getOrder } from "../../universal/utils/orderUtils";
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
	/** Required — every outbound message has a content variant. */
	contentVariant: ContentVariant;
	promotionId: number | null;
	orderId: number | null;
	cartData: Record<string, unknown> | null;
	expiresAt: Date;
	sentAt: Date;
	dryRun: boolean;
	destination: ShortUrlDestination;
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

	// `contentVariantId` and `strategyId` are intentionally NOT duplicated
	// here — they live on `outbound_messages.content_variant.id` /
	// `outbound_messages.strategy_id` and are reachable through the
	// `shortened_urls.outbound_message_id` join (`resolve-slug` does so).
	const shortUrlMetadata = {
		destination: params.destination,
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
			content_variant: params.contentVariant,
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

/**
 * Given a `ShortUrlDestination`, returns the data the worker needs to
 * persist on the `shortened_urls` row:
 *   - `orderId`   — present iff destination kind === "order"
 *   - `cartData`  — Order JSON for cart/order destinations (Zod-parsed
 *                   for safety); `null` otherwise
 *
 * Pulled out of the SMS worker so the worker doesn't have to mash Order
 * JSON itself.
 */
export async function resolveDestinationPayload(
	destination: ShortUrlDestination,
): Promise<{ orderId: number | null; cartData: Record<string, unknown> | null }> {
	let rawOrderJson: unknown = null;
	let orderId: number | null = null;

	if (destination.kind === "order") {
		orderId = destination.orderId;
		rawOrderJson = await getOrder(destination.orderId, supabase);
	} else if (destination.kind === "cart") {
		rawOrderJson = destination.cartData;
	}

	if (rawOrderJson == null) {
		return { orderId, cartData: null };
	}

	const parsed = OrderSchema.safeParse(rawOrderJson);
	if (!parsed.success) {
		console.warn(
			"[SHORT_URL] OrderSchema validation warnings (non-blocking):",
			JSON.stringify(parsed.error.issues),
		);
		return { orderId, cartData: null };
	}

	return {
		orderId,
		cartData: JSON.parse(JSON.stringify(parsed.data)),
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
