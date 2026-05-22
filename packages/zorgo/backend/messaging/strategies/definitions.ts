import type { Order } from "../../../universal";
import { getOrder } from "../../../universal/utils/orderUtils";
import { createBackendSupabase } from "../../supabase";
import type {
	StrategyDefinition,
	StrategyEligibility,
	StrategyRenderContext,
	StrategyRenderResult,
} from "./types";

const supabase = createBackendSupabase("zorgo-backend-messaging-strategies");

type LatestOrderContext = {
	order: Order;
	leadItemName: string | null;
};

async function loadLatestOrderContext(
	customerId: number,
	franchiseId: number,
): Promise<LatestOrderContext | null> {
	const { data: locations, error: locationError } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", franchiseId);

	if (locationError || !locations?.length) {
		console.error("[STRATEGIES] Failed to fetch location IDs:", locationError);
		return null;
	}

	const locationIds = locations.map((location) => Number(location.location_id));
	
	if (!locationIds.length) return null;

	const { data: orderData, error: orderError } = await supabase
		.from("orders")
		.select("*")
		.eq("customer_id", customerId)
		.in("location_id", locationIds)
		.order("time_placed", { ascending: false })
		.limit(1)
		.single();

	if (orderError) {
		console.error("[STRATEGIES] Failed to fetch orders:", orderError);
		return null;
	}

	if (!orderData) {
		console.error("[STRATEGIES] No orders found for customer:", customerId);
		return null;
	}

	const latestOrderId = orderData.order_id;
	if (!latestOrderId) return null;

	const order = await getOrder(latestOrderId, supabase);
	if (!order) return null;

	return {
		order,
		leadItemName: getLeadItem(order),
	};
}

function getLeadItem(order: Order): string {
	const sortedItems = order.items.sort((a, b) => b.price - a.price);
	const leadItem = sortedItems[0].name.trim();
	return leadItem;
}

function namedMinuteHook(firstName?: string | null): string {
	const cleanName = firstName?.trim();
	return cleanName
		? `It's been a minute, ${cleanName}!`
		: "It's been a minute!";
}

// ---------------------------------------------------------------
// habitBuilder: turn a first order into a second order.
// ---------------------------------------------------------------

export const habitBuilderStrategy: StrategyDefinition = {
	id: "habitBuilder",
	description:
		"Convert first-time customers into a second order during the highest-likelihood repeat window.",
	evaluate(traits): StrategyEligibility {
		const days = traits.daysSinceLastOrder;
		if (traits.orderCount !== 1 || days == null || days < 7 || days > 14) {
			return { eligible: false, score: 0, reason: "outside_repeat_window" };
		}
		return { eligible: true, score: 100 };
	},
	async render(context: StrategyRenderContext): Promise<StrategyRenderResult> {
		const latest = await loadLatestOrderContext(
			context.customerId,
			context.franchiseId,
		);

		if (!latest) {
			return {
				strategyId: habitBuilderStrategy.id,
				variantId: `${habitBuilderStrategy.id}:menu_fallback`,
				usedFallback: true,
				action: { kind: "menu" },
				message: {
					hook: "Hungry?",
					core: "Come see what is new on the menu.",
				},
			};
		}

		return {
			strategyId: habitBuilderStrategy.id,
			variantId: `${habitBuilderStrategy.id}:reorder_last`,
			usedFallback: false,
			action: {
				kind: "reorder_last",
				orderId: latest.order.order_id,
				cartData: latest.order,
			},
			message: {
				hook: "Hungry?",
				core: latest.leadItemName
					? `Your ${latest.leadItemName} is ready to be reordered.`
					: "Your usual is ready to be reordered.",
			},
		};
	},
};

// ---------------------------------------------------------------
// promotionalBlast: one-time promo broadcast to all subscribers.
// ---------------------------------------------------------------

export const promotionalBlastStrategy: StrategyDefinition = {
	id: "promotionalBlast",
	description:
		"Manually triggered blast that sends a specific promotion to all subscribed customers.",
	evaluate(): StrategyEligibility {
		// Always eligible as a last-resort fallback. Score 1 ensures targeted
		// strategies (habitBuilder, routineRescuer) always win when applicable.
		// Blast runs reach this via overrideId and never depend on score.
		return { eligible: true, score: 1 };
	},
	async render(context: StrategyRenderContext): Promise<StrategyRenderResult> {
		const promotionId = context.promotionId;

		if (promotionId) {
			const { data: promo } = await supabase
				.from("promotions")
				.select("name, description, discount_value, promotion_type_id")
				.eq("id", promotionId)
				.single();

			if (promo) {
				// Prefer the human-authored description (e.g. "All regular tacos are $2!").
				// Fall back to a computed label when description is absent.
				const discountLabel =
					promo.promotion_type_id === 1
						? `${promo.discount_value}% off`
						: `$${(promo.discount_value / 100).toFixed(2)} off`;

				const core = promo.description
					? `${context.franchiseName}: ${promo.description}`
					: `${context.franchiseName}: ${promo.name} — ${discountLabel} today only.`;

				return {
					strategyId: promotionalBlastStrategy.id,
					variantId: `${promotionalBlastStrategy.id}:promotion`,
					usedFallback: false,
					action: { kind: "menu" },
					message: {
						hook: context.firstName ? `Hey ${context.firstName}!` : "Special offer!",
						core,
					},
				};
			}
		}

		// Fallback: no promotion found, use generic message
		return {
			strategyId: promotionalBlastStrategy.id,
			variantId: `${promotionalBlastStrategy.id}:generic`,
			usedFallback: true,
			action: { kind: "menu" },
			message: {
				hook: context.firstName ? `${context.firstName}, a deal for you!` : "A deal for you!",
				core: `${context.franchiseName}: We have a special offer just for you.`,
			},
		};
	},
};

// ---------------------------------------------------------------
// routineRescuer: re-engage repeat customers who have gone quiet.
// ---------------------------------------------------------------

export const routineRescuerStrategy: StrategyDefinition = {
	id: "routineRescuer",
	description:
		"Re-engage repeat customers who have gone quiet long enough to risk falling out of habit.",
	evaluate(traits): StrategyEligibility {
		const days = traits.daysSinceLastOrder;
		if (traits.orderCount < 3 || days == null || days < 14) {
			return {
				eligible: false,
				score: 0,
				reason: "not_lapsed_repeat_customer",
			};
		}
		return {
			eligible: true,
			score: 50 + Math.min(traits.orderCount, 20) + Math.min(days, 30),
		};
	},
	async render(context: StrategyRenderContext): Promise<StrategyRenderResult> {
		const latest = await loadLatestOrderContext(
			context.customerId,
			context.franchiseId,
		);

		if (!latest) {
			return {
				strategyId: routineRescuerStrategy.id,
				variantId: `${routineRescuerStrategy.id}:menu_fallback`,
				usedFallback: true,
				action: { kind: "menu" },
				message: {
					hook: namedMinuteHook(context.firstName),
					core: "Take another look at the menu whenever you are ready.",
				},
			};
		}

		return {
			strategyId: routineRescuerStrategy.id,
			variantId: `${routineRescuerStrategy.id}:reorder_last`,
			usedFallback: false,
			action: {
				kind: "reorder_last",
				orderId: latest.order.order_id,
				cartData: latest.order,
			},
			message: {
				hook: namedMinuteHook(context.firstName),
				core: "Get your usual queued up and waiting for you.",
			},
		};
	},
};
