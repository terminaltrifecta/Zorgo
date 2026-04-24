import type { Order, Promotion } from "../../../universal";
import {
	calculatePromoDiscount,
	calculateOrderTotal,
	calculateDisplayTotalBeforeTip,
} from "../../../universal/utils/priceUtils";
import { getOrder } from "../../../universal/utils/orderUtils";
import { createBackendSupabase } from "../../supabase";
import { getFranchiseLocations } from "../services/targeting";
import type {
	StrategyDefinition,
	StrategyEligibility,
	StrategyRenderContext,
	StrategyRenderResult,
} from "./types";

const supabase = createBackendSupabase("zorgo-backend-messaging-strategies");

async function getCustomerMostRecentOrder(
	customerId: number,
	franchiseId: number,
): Promise<Order | null> {
	const locationIds = await getFranchiseLocations(franchiseId);
	if (!locationIds.length) return null;

	const { data: orders } = await supabase
		.from("orders")
		.select("*")
		.eq("customer_id", customerId)
		.in("location_id", locationIds)
		.order("time_placed", { ascending: false })
		.limit(1);

	return orders?.[0] ?? null;
}

async function findBestPromoForOrder(
	order: Order,
	franchiseId: number,
): Promise<Promotion | null> {
	const currentDate = new Date().toISOString();
	const { data: promos } = await supabase
		.from("promotions")
		.select("*")
		.eq("franchise_id", franchiseId)
		.eq("is_active", true)
		.eq("is_automatic", true)
		.or(`location_id.is.null,location_id.eq.${order.location_id}`)
		.lte("start_date", currentDate)
		.gte("end_date", currentDate);

	if (!promos?.length) return null;

	let best: Promotion | null = null;
	let bestDiscount = 0;
	for (const promo of promos) {
		const discount = calculatePromoDiscount(
			promo,
			order.subtotal ?? 0,
			order.location_id,
		);
		if (discount > bestDiscount) {
			bestDiscount = discount;
			best = promo as Promotion;
		}
	}
	return best;
}

async function loadPromo(promotionId: number): Promise<Promotion | null> {
	const { data } = await supabase
		.from("promotions")
		.select("*")
		.eq("promotion_id", promotionId)
		.single();
	return (data as Promotion) ?? null;
}

function withFranchisePrefix(name: string, rest: string): string {
	return `${name.toUpperCase()}: ${rest}`;
}

// ---------------------------------------------------------------
// reorderNudge: customer has ordered before, no promo required.
// ---------------------------------------------------------------

export const reorderNudgeStrategy: StrategyDefinition = {
	id: "reorderNudge",
	description:
		"Nudge customers with past orders to reorder their favorites. No promo required.",
	allowedChannels: ["sms"],
	allowsRecipientAi: true,
	consultsRecommendations: true,
	evaluate(traits): StrategyEligibility {
		if (traits.orderCount < 1) {
			return { eligible: false, score: 0, reason: "no_past_orders" };
		}
		// Favor customers with recent history and steady cadence.
		let score = 10 + Math.min(traits.orderCount, 20);
		if (traits.daysSinceLastOrder != null) {
			// Reward being somewhat stale (1-6 weeks) more than very fresh.
			const d = traits.daysSinceLastOrder;
			if (d < 3) score -= 5;
			else if (d < 30) score += 5;
			else if (d < 90) score += 2;
		}
		return { eligible: true, score };
	},
	async render(context: StrategyRenderContext): Promise<StrategyRenderResult> {
		const { customerId, franchiseId, franchiseName, runContent } = context;
		const lastOrder = await getCustomerMostRecentOrder(
			customerId,
			franchiseId,
		);

		if (!lastOrder) {
			return {
				text: withFranchisePrefix(
					franchiseName,
					runContent?.fallbackText ?? "Hungry? Check out our latest menu:",
				),
				destination: { kind: "generic", franchiseId },
				variantId: `${reorderNudgeStrategy.id}:fallback`,
			};
		}

		return {
			text: withFranchisePrefix(
				franchiseName,
				"Hungry? Tap to reorder your favorites:",
			),
			destination: { kind: "order", orderId: lastOrder.order_id },
			variantId: `${reorderNudgeStrategy.id}:reorder`,
		};
	},
};

// ---------------------------------------------------------------
// promoPush: run has a promo; personalize around past order total.
// ---------------------------------------------------------------

export const promoPushStrategy: StrategyDefinition = {
	id: "promoPush",
	description:
		"Push a specific promo, ideally framed against the customer's typical order total.",
	allowedChannels: ["sms"],
	allowsRecipientAi: true,
	consultsRecommendations: false,
	evaluate(traits): StrategyEligibility {
		// Works for anyone, but is strongest when we have an order history to anchor pricing.
		const score = traits.orderCount > 0 ? 15 : 5;
		return { eligible: true, score };
	},
	async render(context: StrategyRenderContext): Promise<StrategyRenderResult> {
		const { customerId, franchiseId, franchiseName, promotionId } = context;

		const promo = promotionId ? await loadPromo(promotionId) : null;
		const lastOrder = await getCustomerMostRecentOrder(
			customerId,
			franchiseId,
		);

		if (promo && lastOrder) {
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

				return {
					text: withFranchisePrefix(
						franchiseName,
						`We miss you!! Click this link to get your usual order for only ${totalStr}!`,
					),
					destination: { kind: "order", orderId: fullOrder.order_id },
					variantId: `${promoPushStrategy.id}:typical_order`,
					metadata: { promoId: promo.id },
				};
			}
		}

		if (promo) {
			return {
				text: withFranchisePrefix(
					franchiseName,
					"We have a special offer for you! Click here to unlock:",
				),
				destination: {
					kind: "generic",
					franchiseId,
					promotionId: promo.id,
				},
				variantId: `${promoPushStrategy.id}:generic_promo`,
				metadata: { promoId: promo.id },
			};
		}

		// No promo on run → fall back to reorder nudge copy.
		return reorderNudgeStrategy.render(context);
	},
};

// ---------------------------------------------------------------
// winBackRegulars: customers with several past orders who went quiet.
// ---------------------------------------------------------------

export const winBackRegularsStrategy: StrategyDefinition = {
	id: "winBackRegulars",
	description:
		"Re-engage regulars who have slowed down. Prefers a promo if the run has one.",
	allowedChannels: ["sms"],
	allowsRecipientAi: true,
	consultsRecommendations: true,
	evaluate(traits): StrategyEligibility {
		if (traits.orderCount < 3) {
			return { eligible: false, score: 0, reason: "not_a_regular" };
		}
		const days = traits.daysSinceLastOrder ?? 0;
		if (days < 21) {
			return { eligible: false, score: 0, reason: "still_recent" };
		}
		// Strongest around 3-12 weeks of silence.
		let score = 20 + Math.min(traits.orderCount, 30);
		if (days < 45) score += 10;
		else if (days < 120) score += 5;
		return { eligible: true, score };
	},
	async render(context: StrategyRenderContext): Promise<StrategyRenderResult> {
		const { customerId, franchiseId, franchiseName, promotionId } = context;
		const lastOrder = await getCustomerMostRecentOrder(
			customerId,
			franchiseId,
		);

		let promo: Promotion | null = null;
		if (promotionId) {
			promo = await loadPromo(promotionId);
		} else if (lastOrder) {
			promo = await findBestPromoForOrder(lastOrder, franchiseId);
		}

		if (promo && lastOrder) {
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
				return {
					text: withFranchisePrefix(
						franchiseName,
						`It's been a while! Get your usual for only ${totalStr}:`,
					),
					destination: { kind: "order", orderId: fullOrder.order_id },
					variantId: `${winBackRegularsStrategy.id}:typical_order`,
					metadata: { promoId: promo.id },
				};
			}
		}

		if (promo) {
			return {
				text: withFranchisePrefix(
					franchiseName,
					"We miss you! Here is an offer to bring you back:",
				),
				destination: {
					kind: "generic",
					franchiseId,
					promotionId: promo.id,
				},
				variantId: `${winBackRegularsStrategy.id}:generic_promo`,
				metadata: { promoId: promo.id },
			};
		}

		if (lastOrder) {
			return {
				text: withFranchisePrefix(
					franchiseName,
					"It's been a while. Tap to reorder your favorite:",
				),
				destination: { kind: "order", orderId: lastOrder.order_id },
				variantId: `${winBackRegularsStrategy.id}:reorder`,
			};
		}

		return {
			text: withFranchisePrefix(franchiseName, "We miss you! Check the menu:"),
			destination: { kind: "generic", franchiseId },
			variantId: `${winBackRegularsStrategy.id}:fallback`,
		};
	},
};

// ---------------------------------------------------------------
// reactivateOneHit: customers with exactly one past order.
// ---------------------------------------------------------------

export const reactivateOneHitStrategy: StrategyDefinition = {
	id: "reactivateOneHit",
	description:
		"Nudge one-time customers to return for a second order, leading with a promo when available.",
	allowedChannels: ["sms"],
	allowsRecipientAi: false,
	consultsRecommendations: false,
	evaluate(traits): StrategyEligibility {
		if (traits.orderCount !== 1) {
			return { eligible: false, score: 0, reason: "not_one_hit" };
		}
		const days = traits.daysSinceLastOrder ?? 0;
		if (days < 14) {
			return { eligible: false, score: 0, reason: "still_fresh" };
		}
		return { eligible: true, score: 12 };
	},
	async render(context: StrategyRenderContext): Promise<StrategyRenderResult> {
		const { customerId, franchiseId, franchiseName, promotionId } = context;
		const lastOrder = await getCustomerMostRecentOrder(
			customerId,
			franchiseId,
		);
		const promo = promotionId ? await loadPromo(promotionId) : null;

		if (promo) {
			return {
				text: withFranchisePrefix(
					franchiseName,
					"Come back for a second round — here's a little something on us:",
				),
				destination: {
					kind: "generic",
					franchiseId,
					promotionId: promo.id,
				},
				variantId: `${reactivateOneHitStrategy.id}:generic_promo`,
				metadata: { promoId: promo.id },
			};
		}

		if (lastOrder) {
			return {
				text: withFranchisePrefix(
					franchiseName,
					"Hungry again? Tap to reorder what you loved:",
				),
				destination: { kind: "order", orderId: lastOrder.order_id },
				variantId: `${reactivateOneHitStrategy.id}:reorder`,
			};
		}

		return {
			text: withFranchisePrefix(
				franchiseName,
				"Come check out what's new on the menu:",
			),
			destination: { kind: "generic", franchiseId },
			variantId: `${reactivateOneHitStrategy.id}:fallback`,
		};
	},
};
