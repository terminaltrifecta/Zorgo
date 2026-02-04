import { randomBytes } from "crypto";
import { z } from "zod";
import { toZonedTime } from "date-fns-tz";
import type { ShortUrlDestination, TargetGroup, Promotion } from "@zorgo/universal";
import { TargetGroupSchema } from "@zorgo/universal";
import { supabase } from "../../lib/clients";
import { SHORT_URL_BASE, SMS_CHAR_LIMIT } from "./config";
import { appendBlastError } from "../utils/messagingUtils";

// ----------------------------------------------------------------
// Slug Generation
// ----------------------------------------------------------------

const BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function generateSlug(length = 7): string {
	const bytes = randomBytes(length);
	let out = "";
	for (let i = 0; i < length; i++) {
		out += BASE62[bytes[i] % BASE62.length];
	}
	return out;
}

// ----------------------------------------------------------------
// Short URL Creation
// ----------------------------------------------------------------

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
	let slug = generateSlug(7);

	// Best-effort uniqueness: try a few times if collision exists.
	for (let attempt = 0; attempt < 3; attempt++) {
		const { data: existing } = await supabase
			.from("shortened_urls")
			.select("id")
			.eq("slug", slug)
			.limit(1);

		if (!existing?.length) break;
		slug = generateSlug(7);
	}

	const { data, error } = await supabase.rpc(
		"messaging_create_short_url_and_log",
		{
			p_blast_id: params.blastId,
			p_customer_id: params.customerId,
			p_franchise_id: params.franchiseId,
			p_phone_number: params.phoneNumber,
			p_promotion_id: params.promotionId,
			p_order_id: params.orderId,
			p_cart_data: params.cartData,
			p_expires_at: params.expiresAt.toISOString(),
			p_slug: slug,
			p_sent_at: params.sentAt.toISOString(),
			p_dry_run: params.dryRun,
		},
	);

	if (error) {
		throw new Error(
			`RPC messaging_create_short_url_and_log failed: ${error.message}`,
		);
	}

	const row = Array.isArray(data) ? data[0] : data;
	const parsed = RpcResultSchema.parse(row);

	const shortUrl = `${SHORT_URL_BASE}/${slug}`;

	return {
		shortenedUrlId: parsed.shortened_url_id,
		sentMessageLogId: parsed.sent_message_log_id,
		slug,
		shortUrl,
	};
}

// ----------------------------------------------------------------
// SMS Text Building
// ----------------------------------------------------------------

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

// ----------------------------------------------------------------
// Customer Targeting
// ----------------------------------------------------------------

export type TargetCustomer = {
	customerId: number;
	phoneNumber: string;
	allowMarketing: boolean;
};

/**
 * Returns customers matching the target group criteria.
 */
export async function getTargetCustomers(params: {
	franchiseId: number;
	targetGroup: TargetGroup;
}): Promise<TargetCustomer[]> {
	const { franchiseId } = params;
	const targetGroup = TargetGroupSchema.parse(params.targetGroup);

	const { data, error } = await supabase
		.from("customers")
		.select("customer_id, phone_number, allow_marketing")
		.not("phone_number", "is", null)
		.limit(10_000);

	if (error) {
		console.error("[MESSAGING][TARGETING] Failed to load customers:", error);
		return [];
	}

	const customers: TargetCustomer[] =
		data?.map((row: any) => ({
			customerId: Number(row.customer_id),
			phoneNumber: String(row.phone_number),
			allowMarketing: row.allow_marketing !== false,
		})) ?? [];

	switch (targetGroup) {
		case "Regulars":
			return regulars({ franchiseId, customers });
		case "BigBuyers":
			return bigBuyers({ franchiseId, customers });
		case "OneHitWonders":
			return oneHitWonders({ franchiseId, customers });
	}
}

async function regulars(params: {
	franchiseId: number;
	customers: TargetCustomer[];
}): Promise<TargetCustomer[]> {
	// TODO: replace with real order stats query
	return params.customers;
}

async function bigBuyers(params: {
	franchiseId: number;
	customers: TargetCustomer[];
}): Promise<TargetCustomer[]> {
	// TODO: replace with real spend aggregation query
	return params.customers;
}

async function oneHitWonders(params: {
	franchiseId: number;
	customers: TargetCustomer[];
}): Promise<TargetCustomer[]> {
	// TODO: replace with real order stats query
	return params.customers;
}

// ----------------------------------------------------------------
// Personalized Content
// ----------------------------------------------------------------

export type PersonalizedContent = {
	text: string;
	destination: ShortUrlDestination;
};

/**
 * Returns personalized SMS content for a customer.
 * 
 * For manual blasts with a promotionId, uses the provided promotion.
 * For auto blasts (no promotionId), determines the best promotion per-customer
 * based on their most recent order.
 */
export async function getPersonalizedContent(params: {
	customerId: number;
	franchiseId: number;
	promotionId?: number;
	blastId?: string;
}): Promise<PersonalizedContent> {
	const { customerId, franchiseId, promotionId, blastId } = params;

	try {
		// Manual blast with explicit promotion - use it directly
		if (promotionId) {
			return {
				text: "Your exclusive offer is ready. Tap to redeem:",
				destination: {
					kind: "generic",
					franchiseId,
					promotionId,
				},
			};
		}

		// Auto blast - determine promo per-customer based on their last order
		const lastOrder = await getCustomerMostRecentOrder(customerId, franchiseId);
		
		if (!lastOrder) {
			// No order history - send generic link
			return {
				text: "Ready for your next order? Tap to start:",
				destination: {
					kind: "generic",
					franchiseId,
				},
			};
		}

		// Check if any active promotion would make their order cheaper
		const bestPromo = await findBestPromoForOrder(lastOrder, franchiseId);

		if (bestPromo?.id) {
			return {
				text: "Your exclusive offer is ready. Tap to redeem:",
				destination: {
					kind: "order",
					orderId: lastOrder.order_id,
				},
			};
		}

		// No applicable promo - send link with their previous order (cart)
		return {
			text: "Ready to reorder? Tap here:",
			destination: {
				kind: "order",
				orderId: lastOrder.order_id,
			},
		};
	} catch (err: any) {
		console.error("[MESSAGING] getPersonalizedContent error:", err);
		
		if (blastId) {
			await appendBlastError({
				blastId,
				code: "PERSONALIZED_CONTENT_FAILED",
				message: err?.message ?? String(err),
			});
		}

		// Fallback to generic link
		return {
			text: "Tap to start your order:",
			destination: {
				kind: "generic",
				franchiseId,
				...(promotionId ? { promotionId } : {}),
			},
		};
	}
}

// ----------------------------------------------------------------
// Order Lookup for Personalization
// ----------------------------------------------------------------

interface SimpleOrder {
	order_id: number;
	location_id: number;
	subtotal: number;
}

/**
 * Gets a customer's most recent order for a franchise.
 */
async function getCustomerMostRecentOrder(
	customerId: number,
	franchiseId: number
): Promise<SimpleOrder | null> {
	// Get location IDs for this franchise
	const { data: locations, error: locError } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", franchiseId);

	if (locError || !locations?.length) {
		return null;
	}

	const locationIds = locations.map((l) => l.location_id);

	// Get customer's most recent order at any of these locations
	const { data: orders, error: orderError } = await supabase
		.from("orders")
		.select("order_id, location_id, subtotal")
		.eq("customer_id", customerId)
		.in("location_id", locationIds)
		.order("time_placed", { ascending: false })
		.limit(1);

	if (orderError || !orders?.length) {
		return null;
	}

	const order = orders[0];
	return {
		order_id: order.order_id,
		location_id: order.location_id,
		subtotal: order.subtotal ?? 0,
	};
}

/**
 * Finds the best active promotion that would make the order cheaper.
 * Returns null if no applicable promotion exists.
 */
async function findBestPromoForOrder(
	order: SimpleOrder,
	franchiseId: number
): Promise<Promotion | null> {
	const now = new Date();
	const currentDate = now.toISOString();

	// Query active, automatic promotions for this franchise
	const { data: promos, error } = await supabase
		.from("promotions")
		.select("*")
		.eq("franchise_id", franchiseId)
		.eq("is_active", true)
		.eq("is_automatic", true)
		.or(`location_id.is.null,location_id.eq.${order.location_id}`)
		.lte("start_date", currentDate)
		.gte("end_date", currentDate);

	if (error || !promos?.length) {
		return null;
	}

	// Find the promotion with the highest discount
	let bestPromo: Promotion | null = null;
	let bestDiscount = 0;

	for (const promo of promos) {
		const discount = calculatePromoDiscountSimple(promo, order.subtotal);
		if (discount > bestDiscount) {
			bestDiscount = discount;
			bestPromo = promo as Promotion;
		}
	}

	return bestPromo;
}

/**
 * Simplified promo discount calculation for messaging purposes.
 * Validates min purchase and calculates discount amount.
 */
function calculatePromoDiscountSimple(
	promo: any,
	orderAmount: number
): number {
	// Check minimum purchase requirement
	if (promo.min_purchase_amount && orderAmount < promo.min_purchase_amount) {
		return 0;
	}

	// Calculate discount based on type
	if (promo.promotion_type_id === 1) {
		// Percentage discount
		return Math.floor(orderAmount * (promo.discount_value / 100));
	} else if (promo.promotion_type_id === 2) {
		// Fixed amount discount
		const discount = promo.discount_value;
		return discount > orderAmount ? orderAmount : discount;
	}

	return 0;
}

// ----------------------------------------------------------------
// Quiet Hours / Scheduling
// ----------------------------------------------------------------

export function computeNextAllowedSendTime(params: {
	now: Date;
	timezone: string;
	quietHours: { start: string; end: string };
}): Date {
	const { now, timezone, quietHours } = params;

	const localNow = toZonedTime(now, timezone);
	const { hour: startHour, minute: startMinute } = parseHHMM(quietHours.start);
	const { hour: endHour, minute: endMinute } = parseHHMM(quietHours.end);

	const startToday = new Date(localNow);
	startToday.setHours(startHour, startMinute, 0, 0);

	const endToday = new Date(localNow);
	endToday.setHours(endHour, endMinute, 0, 0);

	if (localNow < startToday) return startToday;
	if (localNow > endToday) {
		const startTomorrow = new Date(startToday);
		startTomorrow.setDate(startTomorrow.getDate() + 1);
		return startTomorrow;
	}

	return localNow;
}

function parseHHMM(value: string): { hour: number; minute: number } {
	const [hh, mm] = value.split(":").map((v) => Number(v));
	return { hour: hh || 0, minute: mm || 0 };
}
