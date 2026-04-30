import { toZonedTime } from "date-fns-tz";
import { parse, addDays } from "date-fns";
import type { Promotion, Order } from "../../../universal";
import { Platforms } from "../../../universal/interfaces";
import {
	calculatePromoDiscount,
	calculateOrderTotal,
	calculateDisplayTotalBeforeTip,
} from "../../../universal/utils/priceUtils";
import { getOrder } from "../../../universal/utils/orderUtils";
import { createBackendSupabase } from "../../supabase";

const supabase = createBackendSupabase("zorgo-backend-messaging");

export type PersonalizedContent = {
	text: string;
	orderId?: number | null;
	cartData?: Order | null;
	promotionId?: number | null;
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
	const { customerId, franchiseId, promotionId } = params;

	try {
		const { data: franchise } = await supabase
			.from("franchises")
			.select("name")
			.eq("franchise_id", franchiseId)
			.single();

		const franchiseName = franchise?.name?.toUpperCase();

		const lastOrder = await getCustomerMostRecentOrder(customerId, franchiseId);

		let promo: Promotion | null = null;
		if (promotionId) {
			const { data } = await supabase
				.from("promotions")
				.select("*")
				.eq("promotion_id", promotionId)
				.single();
			promo = data as Promotion;
		} else if (lastOrder) {
			promo = await findBestPromoForOrder(lastOrder, franchiseId);
		}

		let text = "";
		let orderId: number | null = null;
		let cartData: Order | null = null;
		let resolvedPromotionId: number | null = promo?.id ?? promotionId ?? null;

		if (promo && lastOrder) {
			const fullOrder = await getOrder(lastOrder.order_id, supabase);
			if (fullOrder) {
				const subtotalCents = calculateOrderTotal(fullOrder);
				const discountCents = calculatePromoDiscount(promo, {
					order: fullOrder,
					platform: Platforms.Website,
					locationId: fullOrder.location_id,
				});
				const totalCents = calculateDisplayTotalBeforeTip(
					subtotalCents,
					discountCents,
				);
				const totalStr = `$${(totalCents / 100).toFixed(2)}`;

				text = `${franchiseName}: We miss you! Use this link to get your typical order for only ${totalStr}!`;
				orderId = fullOrder.order_id;
				cartData = fullOrder;
			} else {
				text = `${franchiseName}: Here is a special offer just for you! Tap to redeem:`;
			}
		} else if (promo) {
			text = `${franchiseName}: Here is a special offer just for you! Tap to redeem:`;
		} else if (lastOrder) {
			text = `${franchiseName}: Hungry? Tap to reorder your favorites:`;
			orderId = lastOrder.order_id;
		} else {
			text = `${franchiseName}: Hungry? Check out our latest menu:`;
		}

		return { text, orderId, cartData, promotionId: resolvedPromotionId };
	} catch (err: any) {
		console.error("[PERSONALIZATION] getPersonalizedContent error:", err);

		return {
			text: "Check out our latest menu:",
			promotionId: promotionId ?? null,
		};
	}
}

async function getCustomerMostRecentOrder(
	customerId: number,
	franchiseId: number,
): Promise<Order | null> {
	const { data: locations, error: locationError } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", franchiseId);

	if (locationError || !locations?.length) return null;

	const locationIds = locations
		.map((location) => Number(location.location_id));
	if (!locationIds.length) return null;

	const { data: orders, error: orderError } = await supabase
		.from("orders")
		.select("*")
		.eq("customer_id", customerId)
		.in("location_id", locationIds)
		.order("time_placed", { ascending: false })
		.limit(1);

	if (orderError || !orders?.length) return null;

	return orders[0];
}

async function findBestPromoForOrder(
	order: Order,
	franchiseId: number,
): Promise<Promotion | null> {
	const currentDate = new Date().toISOString();

	const { data: promos, error } = await supabase
		.from("promotions")
		.select("*")
		.eq("franchise_id", franchiseId)
		.eq("is_active", true)
		.eq("is_automatic", true)
		.or(`location_id.is.null,location_id.eq.${order.location_id}`)
		.lte("start_date", currentDate)
		.gte("end_date", currentDate);

	if (error || !promos?.length) return null;

	let bestPromo: Promotion | null = null;
	let bestDiscount = 0;

	for (const promo of promos) {
		const discount = calculatePromoDiscount(promo, {
			order: order as Order,
			platform: Platforms.Website,
			locationId: order.location_id,
		});
		if (discount > bestDiscount) {
			bestDiscount = discount;
			bestPromo = promo as Promotion;
		}
	}

	return bestPromo;
}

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

	const startToday = parse(sendWindow.start, "HH:mm", localNow);
	const endToday = parse(sendWindow.end, "HH:mm", localNow);

	if (localNow < startToday) return startToday;
	if (localNow > endToday) {
		return addDays(startToday, 1);
	}

	return localNow;
}
