import { randomBytes } from "crypto";
import { z } from "zod";
import { toZonedTime } from "date-fns-tz";
import { subMonths } from "date-fns";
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

	switch (targetGroup) {
		case "Regulars":
			return regulars({ franchiseId });
		case "BigBuyers":
			return bigBuyers({ franchiseId });
		case "OneHitWonders":
			return oneHitWonders({ franchiseId });
	}
}

/**
 * Helper to fetch customers by IDs
 */
async function fetchCustomerDetails(customerIds: number[]): Promise<TargetCustomer[]> {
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

	return (data ?? []).map((row: any) => ({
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
	return (data ?? []).map((l: any) => l.location_id);
}

/**
 * Target: Regulars
 * Criteria: >= 3 orders in the last 6 months
 */
async function regulars(params: {
	franchiseId: number;
}): Promise<TargetCustomer[]> {
	const locationIds = await getFranchiseLocations(params.franchiseId);
	if (!locationIds.length) return [];

	const cutoff = subMonths(new Date(), 6).toISOString();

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
		if (count >= 3) eligibleIds.push(cid);
	}

	return fetchCustomerDetails(eligibleIds);
}

/**
 * Target: Big Buyers
 * Criteria: Average Order Value > $40 (across all time or recent)
 */
async function bigBuyers(params: {
	franchiseId: number;
}): Promise<TargetCustomer[]> {
	const locationIds = await getFranchiseLocations(params.franchiseId);
	if (!locationIds.length) return [];

	// Fetch orders with subtotal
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
		const avg = stat.total / stat.count;
		if (avg > 40) eligibleIds.push(cid);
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
		
		const franchiseName = franchise?.name?.toUpperCase() ?? "ZORGO";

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
			// SCENARIO A: Personal Deal (Order + Promo)
			// Calculate savings to make it compelling
			// e.g. "AMIGOS: We miss you! Take 20% off your usual order. $50.00 $40.00"
			
			const originalPrice = lastOrder.subtotal;
			const discountAmount = calculatePromoDiscountSimple(promo, originalPrice);
			const newPrice = Math.max(0, originalPrice - discountAmount);

			const oldPriceStr = `$${originalPrice.toFixed(2)}`;
			const newPriceStr = `$${newPrice.toFixed(2)}`;

			text = `${franchiseName}: We miss you! Use this link to take off your typical order. ${oldPriceStr} ${newPriceStr}`;
			
			destination = {
				kind: "order",
				orderId: lastOrder.order_id,
			};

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
		
		if (blastId) {
			await appendBlastError({
				blastId,
				code: "PERSONALIZED_CONTENT_FAILED",
				message: err?.message ?? String(err),
			});
		}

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
