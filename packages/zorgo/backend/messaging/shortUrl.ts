import { randomBytes } from "crypto";
import { z } from "zod";
import type { ShortUrlDestination } from "../../universal";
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
	shortened_url_id: z.string().uuid(),
	sent_message_log_id: z.string().uuid(),
});

/**
 * Creates a short URL and logs the sent message atomically via Supabase RPC.
 */
export async function createShortUrl(params: {
	blastId: string;
	customerId: number;
	franchiseId: number;
	phoneNumber: string;
	promotionId: number | null;
	orderId: number | null;
	cartData: Record<string, unknown> | null;
	expiresAt: Date;
	sentAt: Date;
	dryRun: boolean;
	destination: ShortUrlDestination;
}): Promise<{
	shortenedUrlId: string;
	sentMessageLogId: string;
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

	const { data, error } = await supabase.rpc("create_sms_log", {
		blast_id: params.blastId,
		customer_id: params.customerId,
		franchise_id: params.franchiseId,
		phone_number: params.phoneNumber,
		promotion_id: params.promotionId,
		order_id: params.orderId,
		cart_data: params.cartData,
		expires_at: params.expiresAt.toISOString(),
		slug,
		sent_at: params.sentAt.toISOString(),
		dry_run: params.dryRun,
	});

	if (error) {
		throw new Error(`RPC create_sms_log failed: ${error.message}`);
	}

	const row = Array.isArray(data) ? data[0] : data;
	const parsed = RpcResultSchema.parse(row);

	const shortUrl = `${baseUrl}/s/${slug}`;

	return {
		shortenedUrlId: parsed.shortened_url_id,
		sentMessageLogId: parsed.sent_message_log_id,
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
