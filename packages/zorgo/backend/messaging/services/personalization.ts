import { toZonedTime } from "date-fns-tz";
import { parse, addDays } from "date-fns";
import type { Promotion, Order } from "../../../universal";
import { Platforms } from "../../../universal/interfaces";
import {
	calculatePromoDiscount,
	calculateOrderSubtotal,
	calculateDisplayTotalBeforeTip,
	getBestPromoDiscount,
} from "../../../universal/utils/priceUtils";
import {
	getOrder,
	applyPromoToCartItems,
} from "../../../universal/utils/orderUtils";
import { createBackendSupabase } from "../../supabase";
import { getActivePromotions } from "../../../universal/utils/menuUtils";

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
			const activePromos = await getActivePromotions(
				supabase,
				franchiseId,
				Platforms.Website,
				lastOrder.location_id,
			);

			const best = getBestPromoDiscount(lastOrder, activePromos, new Date());
			if (best.orderPromo) {
				promo = best.orderPromo;
			} else if (best.itemDiscounts?.length) {
				// Pick the item promo with the highest contribution across all items
				const promoTotals = new Map<number, number>();
				for (const d of best.itemDiscounts) {
					promoTotals.set(
						d.promotionId,
						(promoTotals.get(d.promotionId) ?? 0) + d.discount,
					);
				}
				const topPromoId = [...promoTotals.entries()].sort(
					(a, b) => b[1] - a[1],
				)[0]?.[0];
				promo = activePromos.find((p) => p.id === topPromoId) ?? null;
			}
		}

		let text = "";
		let orderId: number | null = null;
		let cartData: Order | null = null;
		let resolvedPromotionId: number | null = promo?.id ?? promotionId ?? null;

		if (promo && lastOrder) {
			const fullOrder = await getOrder(lastOrder.order_id, supabase);
			if (fullOrder) {
				const subtotalCents = calculateOrderSubtotal(fullOrder);

				const discountCents = calculatePromoDiscount(
					promo,
					fullOrder,
					new Date(),
				);
				const totalCents = calculateDisplayTotalBeforeTip(
					subtotalCents,
					discountCents,
				);
				const totalStr = `$${(totalCents / 100).toFixed(2)}`;

				text = `${franchiseName}: We miss you! Use this link to get your typical order for only ${totalStr}!`;
				orderId = fullOrder.order_id;

				// Embed the promo into cart_data so the short URL carries full promo
				// context without the client needing to resolve promotion_id.
				if (promo.promo_code) {
					cartData = {
						...fullOrder,
						promo_code: promo.promo_code,
						items: fullOrder.items.map((i) => ({
							...i,
							applied_promo_id: undefined,
							discount_amount: undefined,
						})),
					};
				} else {
					cartData = {
						...fullOrder,
						promo_code: undefined,
						items: applyPromoToCartItems(fullOrder.items, promo),
					};
				}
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

	const locationIds = locations.map((location) => Number(location.location_id));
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
