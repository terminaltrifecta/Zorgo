import { randomBytes } from "crypto";
import { z } from "zod";
import { toZonedTime } from "date-fns-tz";
import { subMonths, parse, addDays } from "date-fns";
import type {
	ShortUrlDestination,
	TargetGroup,
	Promotion,
	Order,
} from "@zorgo/universal";
import { TargetGroupSchema } from "@zorgo/universal";
import {
	calculatePromoDiscount,
	calculateOrderTotal,
	calculateDisplayTotalBeforeTip,
} from "@zorgo/universal/utils/priceUtils";
import { getOrder } from "@zorgo/universal/utils/orderUtils";
import { supabase } from "../../lib/clients";
import {
	SMS_CHAR_LIMIT,
	REGULARS_MIN_ORDERS,
	REGULARS_LOOKBACK_MONTHS,
	BIG_BUYERS_MIN_AOV_CENTS,
} from "./config";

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
	// get base url from franchise id
	const { data: franchiseData } = await supabase
		.from("franchises")
		.select("*")
		.eq("franchise_id", params.franchiseId)
		.single();

	const baseUrl = franchiseData?.site_url;

	if (!baseUrl) {
		// cannot send the url if there is no franchise site url
		throw new Error("Franchise site URL not found, cannot send url");
	}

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

	const { data, error } = await supabase.rpc("create_sms_log", {
		blast_id: params.blastId,
		customer_id: params.customerId,
		franchise_id: params.franchiseId,
		phone_number: params.phoneNumber,
		promotion_id: params.promotionId,
		order_id: params.orderId,
		cart_data: params.cartData,
		expires_at: params.expiresAt.toISOString(),
		slug: slug,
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

	switch (targetGroup) {
		case "Regulars":
			return regulars({ franchiseId });
		case "BigBuyers":
			return bigBuyers({ franchiseId });
		case "OneHitWonders":
			return oneHitWonders({ franchiseId });
		default:
			throw new Error(`Invalid target group: ${targetGroup}`);
	}
}

/**
 * Helper to fetch customers by IDs
 */
async function fetchCustomerDetails(
	customerIds: number[],
): Promise<TargetCustomer[]> {
	if (customerIds.length === 0) return [];

	const { data, error } = await supabase
		.from("customers")
		.select("customer_id, phone_number, allow_marketing")
		.in("customer_id", customerIds)
		.not("phone_number", "is", null);

	if (error) {
		console.error("[MESSAGING] Failed to fetch customer details:", error);
		return [];
	}

	return (data ?? []).map((row) => ({
		customerId: Number(row.customer_id),
		phoneNumber: String(row.phone_number),
		allowMarketing: row.allow_marketing !== false,
	}));
}

/**
 * Helper to get all location IDs for a franchise
 */
async function getFranchiseLocations(franchiseId: number): Promise<number[]> {
	const { data } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", franchiseId);
	return (data ?? []).map((l) => l.location_id);
}

/**
 * Target: Regulars
 * Criteria: >= REGULARS_MIN_ORDERS orders in the last REGULARS_LOOKBACK_MONTHS months
 */
async function regulars(params: {
	franchiseId: number;
}): Promise<TargetCustomer[]> {
	const locationIds = await getFranchiseLocations(params.franchiseId);
	if (!locationIds.length) return [];

	const cutoff = subMonths(new Date(), REGULARS_LOOKBACK_MONTHS).toISOString();

	// Fetch orders to aggregate in memory
	// Note: For very large datasets, this should be a DB view or RPC.
	const { data: orders } = await supabase
		.from("orders")
		.select("customer_id")
		.in("location_id", locationIds)
		.gte("time_placed", cutoff);

	if (!orders?.length) return [];

	const counts = new Map<number, number>();
	for (const o of orders) {
		const cid = o.customer_id;
		if (!cid) continue;
		counts.set(cid, (counts.get(cid) || 0) + 1);
	}

	const eligibleIds: number[] = [];
	for (const [cid, count] of counts.entries()) {
		if (count >= REGULARS_MIN_ORDERS) eligibleIds.push(cid);
	}

	return fetchCustomerDetails(eligibleIds);
}

/**
 * Target: Big Buyers
 * Criteria: Average Order Value > BIG_BUYERS_MIN_AOV_CENTS (in cents)
 */
async function bigBuyers(params: {
	franchiseId: number;
}): Promise<TargetCustomer[]> {
	const locationIds = await getFranchiseLocations(params.franchiseId);
	if (!locationIds.length) return [];

	// Fetch orders with subtotal (stored in cents)
	const { data: orders } = await supabase
		.from("orders")
		.select("customer_id, subtotal")
		.in("location_id", locationIds);

	if (!orders?.length) return [];

	const stats = new Map<number, { total: number; count: number }>();
	for (const o of orders) {
		const cid = o.customer_id;
		if (!cid) continue;
		const current = stats.get(cid) || { total: 0, count: 0 };
		current.total += Number(o.subtotal || 0);
		current.count += 1;
		stats.set(cid, current);
	}

	const eligibleIds: number[] = [];
	for (const [cid, stat] of stats.entries()) {
		const avgCents = stat.total / stat.count;
		if (avgCents > BIG_BUYERS_MIN_AOV_CENTS) eligibleIds.push(cid);
	}

	return fetchCustomerDetails(eligibleIds);
}

/**
 * Target: One Hit Wonders
 * Criteria: Exactly 1 order total
 */
async function oneHitWonders(params: {
	franchiseId: number;
}): Promise<TargetCustomer[]> {
	const locationIds = await getFranchiseLocations(params.franchiseId);
	if (!locationIds.length) return [];

	const { data: orders } = await supabase
		.from("orders")
		.select("customer_id")
		.in("location_id", locationIds);

	if (!orders?.length) return [];

	const counts = new Map<number, number>();
	for (const o of orders) {
		const cid = o.customer_id;
		if (!cid) continue;
		counts.set(cid, (counts.get(cid) || 0) + 1);
	}

	const eligibleIds: number[] = [];
	for (const [cid, count] of counts.entries()) {
		if (count === 1) eligibleIds.push(cid);
	}

	return fetchCustomerDetails(eligibleIds);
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
 * Uses a linear logic flow: Franchise -> Order -> Promo -> Message.
 */
export async function getPersonalizedContent(params: {
	customerId: number;
	franchiseId: number;
	promotionId?: number;
	blastId?: string;
}): Promise<PersonalizedContent> {
	const { customerId, franchiseId, promotionId, blastId } = params;

	try {
		// 1. Get Franchise Name (for branding)
		const { data: franchise, error: franchiseError } = await supabase
			.from("franchises")
			.select("name")
			.eq("franchise_id", franchiseId)
			.single();

		const franchiseName = franchise?.name?.toUpperCase();

		// 2. Get Last Order (basis for personalization)
		const lastOrder = await getCustomerMostRecentOrder(customerId, franchiseId);

		// 3. Get/Find Promotion
		let promo: Promotion | null = null;

		if (promotionId) {
			// Manual blast: fetch the specific promotion
			const { data } = await supabase
				.from("promotions")
				.select("*")
				.eq("promotion_id", promotionId)
				.single();
			promo = data as Promotion;
		} else if (lastOrder) {
			// Auto blast: find best promo for this order
			promo = await findBestPromoForOrder(lastOrder, franchiseId);
		}

		// 4. Determine Scenario & Construct Message
		let text = "";
		let destination: ShortUrlDestination;

		if (promo && lastOrder) {
			// SCENARIO A: Personal Deal (Order + Promo) – need full order (items) for price calculation
			const fullOrder = await getOrder(lastOrder.order_id, supabase);
			if (fullOrder) {
				const subtotalCents = calculateOrderTotal(fullOrder);
				const discountCents = calculatePromoDiscount(
					promo,
					subtotalCents,
					fullOrder.location_id,
				);
				const totalCents = calculateDisplayTotalBeforeTip(
					subtotalCents,
					discountCents,
				);
				const totalStr = `$${(totalCents / 100).toFixed(2)}`;

				text = `${franchiseName}: We miss you! Use this link to get your typical order for only ${totalStr}!`;

				destination = {
					kind: "order",
					orderId: fullOrder.order_id,
				};
			} else {
				// Full order failed to load – fall through to promo-only message
				text = `${franchiseName}: Here is a special offer just for you! Tap to redeem:`;
				destination = {
					kind: "generic",
					franchiseId,
					promotionId: promo.id,
				};
			}
		} else if (promo) {
			// SCENARIO B: Generic Deal (Promo only, no suitable order history)
			text = `${franchiseName}: Here is a special offer just for you! Tap to redeem:`;
			destination = {
				kind: "generic",
				franchiseId,
				promotionId: promo.id,
			};
		} else if (lastOrder) {
			// SCENARIO C: Reminder (Order, no Promo)
			text = `${franchiseName}: Hungry? Tap to reorder your favorites:`;
			destination = {
				kind: "order",
				orderId: lastOrder.order_id,
			};
		} else {
			// SCENARIO D: Generic Welcome (No Order, No Promo)
			text = `${franchiseName}: Hungry? Check out our latest menu:`;
			destination = {
				kind: "generic",
				franchiseId,
			};
		}

		return { text, destination };
	} catch (err: any) {
		console.error("[MESSAGING] getPersonalizedContent error:", err);

		// Fail-safe fallback
		return {
			text: "Check out our latest menu:",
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

/**
 * Gets a customer's most recent order for a franchise.
 */
async function getCustomerMostRecentOrder(
	customerId: number,
	franchiseId: number,
): Promise<Order | null> {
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
		.select("*")
		.eq("customer_id", customerId)
		.in("location_id", locationIds)
		.order("time_placed", { ascending: false })
		.limit(1);

	if (orderError || !orders?.length) {
		return null;
	}

	return orders[0];
}

/**
 * Finds the best active promotion that would make the order cheaper.
 * Returns null if no applicable promotion exists.
 */
async function findBestPromoForOrder(
	order: Order,
	franchiseId: number,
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
		const discount = calculatePromoDiscount(
			promo,
			order.subtotal ?? 0,
			order.location_id,
		);
		if (discount > bestDiscount) {
			bestDiscount = discount;
			bestPromo = promo as Promotion;
		}
	}

	return bestPromo;
}

// ----------------------------------------------------------------
// Send Window / Scheduling
// ----------------------------------------------------------------

/**
 * Computes the next allowed send time based on the send window.
 * If current time is within the window, returns now.
 * If before the window, returns the start of today's window.
 * If after the window, returns the start of tomorrow's window.
 */
export function computeNextAllowedSendTime(params: {
	now: Date;
	timezone: string;
	sendWindow: { start: string; end: string };
}): Date {
	const { now, timezone, sendWindow } = params;

	const localNow = toZonedTime(now, timezone);

	// Parse HH:mm strings using date-fns
	const startToday = parse(sendWindow.start, "HH:mm", localNow);
	const endToday = parse(sendWindow.end, "HH:mm", localNow);

	if (localNow < startToday) return startToday;
	if (localNow > endToday) {
		return addDays(startToday, 1);
	}

	return localNow;
}
