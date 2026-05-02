import { getDay, isAfter, isBefore, parse, startOfDay } from "date-fns";
import { Charge, Order, OrderItem, Promotion, Platforms } from "../interfaces";
import { getOrderMethod } from "./orderUtils";

export type OrderPromotionPricingSource = "order" | "items" | "none";

export interface AppliedItemPromotionDiscount {
	itemIndex: number;
	itemId: number;
	promotionId: number;
	discount: number;
}

export interface OrderPromotionPricing {
	subtotal: number;
	discount: number;
	discountedSubtotal: number;
	source: OrderPromotionPricingSource;
	appliedPromotionId?: number;
	itemDiscounts: AppliedItemPromotionDiscount[];
}

/** Same as CartPage: tax and service fee rates for display total. */
export const TAX_RATE = 0.06;
export const SERVICE_FEE_RATE = 0.02;

/**
 * Total the customer sees before tip (discounted subtotal + service fee + tax).
 * Discount is applied first so tax and markup are on the actual sale price.
 * Use for cart display and SMS message so the number matches.
 */
export function calculateDisplayTotalBeforeTip(
	subtotalCents: number,
	discountCents: number,
): number {
	const discountedSubtotalCents = subtotalCents - discountCents;
	const websiteMarkupCents = Math.floor(
		discountedSubtotalCents * SERVICE_FEE_RATE,
	);
	const taxCents = Math.round(discountedSubtotalCents * TAX_RATE);
	return discountedSubtotalCents + websiteMarkupCents + taxCents;
}

export function calculateOrderTotal(
	order: (Partial<Order> & { items: OrderItem[] }) | Order,
) {
	const subtotal = order.items.filter(item => item.status !== "removed").reduce((total, item) => {
		const basePrice = item.price;

		const selectionsTotal =
			item.selections?.reduce((ruleSum, ruleSelection) => {
				return (
					ruleSum +
					ruleSelection.selections.reduce((selSum, selection) => {
						return selSum + selection.upcharge;
					}, 0)
				);
			}, 0) || 0;

		const itemTotal = ((basePrice || 0) + selectionsTotal) * item.quantity;

		return total + itemTotal;
	}, 0);

	return Math.floor(subtotal) as number;
}

export function calculateItemPrice(item: OrderItem): number {
	const basePrice = item.price || 0;

	const selectionsTotal =
		item.selections?.reduce((ruleSum, ruleSelection) => {
			return (
				ruleSum +
				ruleSelection.selections.reduce((selSum, selection) => {
					return selSum + selection.upcharge;
				}, 0)
			);
		}, 0) || 0;

	const itemTotal = (basePrice + selectionsTotal) * item.quantity;

	return itemTotal;
}

/** Completed / captured charges only (matches POS order summary and payment math). */
export function getSuccessfulCharges(charges: Charge[]): Charge[] {
	return (charges ?? []).filter((c) => c.charge_status === 1);
}

// Aggregates multiple charges into a single "main" charge by summing numeric fields.
export function aggergateCharges(charges: Charge[]): Charge {
	const safeCharges = Array.isArray(charges) ? charges : [];

	return safeCharges.reduce<Charge>(
		(acc, charge) => {
			return {
				subtotal: acc.subtotal + charge.subtotal,
				tax: acc.tax + charge.tax,
				tip: (acc.tip || 0) + (charge.tip || 0),
				discount: (acc.discount || 0) + (charge.discount || 0),
				service_fee: (acc.service_fee || 0) + (charge.service_fee || 0),
				total: acc.total + charge.total,
			};
		},
		{
			subtotal: 0,
			tax: 0,
			tip: 0,
			discount: 0,
			service_fee: 0,
			total: 0,
		},
	);
}

/**
 * Computes discount in cents for one promotion given full order context and a reference timestamp.
 * Strictly pure: does not use `new Date()`.
 */
export function calculatePromoDiscount(
	promo: Promotion,
	order: (Partial<Order> & { items: OrderItem[] }) | Order,
	currentDate: Date,
): number {
	if (!order.method_id) {
		throw new Error("Attach method_id to order to calculate promo discount.");
	}

	if (!order.location_id) {
		throw new Error("Attach location_id to order to calculate promo discount.");
	}

	// 1. Preliminary Status Validations
	if (!promo.is_active) return 0;

	// Platform Validation
	const platform = getOrderMethod(order.method_id).toLowerCase() as Platforms;
	if (
		promo.platforms &&
		promo.platforms.length > 0 &&
		!promo.platforms.includes(platform)
	) {
		return 0;
	}

	// Location Validation
	if (promo.location_id && promo.location_id !== order.location_id) {
		return 0;
	}

	// Date Range Validation
	if (promo.start_date && isBefore(currentDate, new Date(promo.start_date))) {
		return 0;
	}
	if (promo.end_date && isAfter(currentDate, new Date(promo.end_date))) {
		return 0;
	}

	// Schedule Validation (Intervals & Time Windows)
	if (promo.schedule_details_json) {
		const { interval, days, start_time, end_time } =
			promo.schedule_details_json;

		if (
			interval === "weekly" &&
			days &&
			// +1: getDay is 0–6 Sun–Sat; schedule uses 1–7
			!days.includes(getDay(currentDate) + 1)
		) {
			return 0;
		}

		const dayStart = startOfDay(currentDate);

		if (start_time) {
			const windowStart = parse(start_time, "HH:mm", dayStart);
			if (isBefore(currentDate, windowStart)) return 0;
		}

		if (end_time) {
			const windowEnd = parse(end_time, "HH:mm", dayStart);
			if (isAfter(currentDate, windowEnd)) return 0;
		}
	}

	// 2. Validate Order-Level Minimums
	const cartSubtotal = calculateOrderTotal(order);
	if (promo.min_purchase_amount && cartSubtotal < promo.min_purchase_amount)
		return 0;

	const cartQuantity = order.items.reduce(
		(sum, item) => sum + item.quantity,
		0,
	);
	if (
		promo.min_purchase_quantity &&
		cartQuantity < promo.min_purchase_quantity
	) {
		return 0;
	}

	// 2. Filter Eligible Items (If the promotion is restricted)
	let eligibleItems = order.items;
	let targetSubtotal = cartSubtotal;

	if (promo.discount_target_type && promo.discount_target_ids?.length) {
		eligibleItems = order.items.filter((item) => {
			if (promo.discount_target_type === "category") {
				return promo.discount_target_ids!.includes(item.category_id);
			}

			if (promo.discount_target_type === "item") {
				return promo.discount_target_ids!.includes(item.base_item_id);
			}

			if (promo.discount_target_type === "item_variant") {
				return promo.discount_target_ids!.includes(item.item_id);
			}
			return false;
		});
		targetSubtotal = eligibleItems.reduce(
			(sum, item) => sum + calculateItemPrice(item),
			0,
		);
	}

	if (eligibleItems.length === 0) return 0;

	// 3. Calculate Discount Value
	let discount = 0;
	if (promo.promotion_type_id === 1) {
		// Percent Off
		discount = targetSubtotal * (promo.discount_value / 100);
	} else if (promo.promotion_type_id === 2) {
		// Fixed Amount Off
		discount = promo.discount_value;
	}

	return Math.min(Math.floor(discount), targetSubtotal);
}

export function calculateOrderPromotionPricing(
	order: (Partial<Order> & { items: OrderItem[] }) | Order,
	promotions: Promotion[],
	currentDate: Date,
): OrderPromotionPricing {
	const subtotal = calculateOrderTotal(order);
	const orderPromo = promotions.find(
		(promo) =>
			promo.promo_code === order.promo_code ||
			String(promo.id) === order.promo_code,
	);

	if (order.promo_code) {
		const discount = orderPromo
			? calculatePromoDiscount(orderPromo, order, currentDate)
			: 0;
		return {
			subtotal,
			discount,
			discountedSubtotal: subtotal - discount,
			source: "order",
			appliedPromotionId: orderPromo?.id,
			itemDiscounts: [],
		};
	}

	const itemDiscounts = order.items.reduce<AppliedItemPromotionDiscount[]>(
		(discounts, item, itemIndex) => {
			const itemPromo = promotions.find(
				(promo) => promo.id === item.applied_promo_id,
			);
			if (!itemPromo?.id) return discounts;

			const discount = calculatePromoDiscount(
				itemPromo,
				{
					...order,
					items: [item],
				},
				currentDate,
			);

			if (discount > 0) {
				discounts.push({
					itemIndex,
					itemId: item.item_id,
					promotionId: itemPromo.id,
					discount,
				});
			}

			return discounts;
		},
		[],
	);
	const discount = itemDiscounts.reduce(
		(total, itemDiscount) => total + itemDiscount.discount,
		0,
	);

	return {
		subtotal,
		discount,
		discountedSubtotal: subtotal - discount,
		source: itemDiscounts.length > 0 ? "items" : "none",
		appliedPromotionId:
			itemDiscounts.length === 1 ? itemDiscounts[0].promotionId : undefined,
		itemDiscounts,
	};
}

export function getBestPromoDiscount(
	order: (Partial<Order> & { items: OrderItem[] }) | Order,
	activePromotions: Promotion[],
	currentDate: Date,
): { promo?: Promotion; discount: number } {
	if (!activePromotions.length) {
		return { discount: 0 };
	}

	let bestPromo: Promotion | undefined;
	let maxDiscount = 0;

	for (const promo of activePromotions) {
		const discountAmount = calculatePromoDiscount(promo, order, currentDate);

		if (discountAmount > maxDiscount) {
			maxDiscount = discountAmount;
			bestPromo = promo;
		}
	}

	return {
		promo: bestPromo,
		discount: maxDiscount,
	};
}

export function filterPromotionByStatus(promos: Promotion[], status: string) {
	if (status === "all") {
		return promos;
	} else if (status === "past") {
		return promos.filter(
			(p) => p.end_date && isBefore(new Date(p.end_date!), new Date()),
		);
	} else if (status === "active") {
		return promos.filter(
			(p) =>
				p.is_active && // not forced off
				(!p.start_date || isBefore(new Date(p.start_date!), new Date())) && // has started
				(!p.end_date || isAfter(new Date(p.end_date!), new Date())), // has not ended
		);
	} else if (status === "inactive") {
		return promos.filter(
			(p) =>
				!p.is_active || // forced off
				isAfter(new Date(p.start_date!), new Date()), // hasn't started yet
		);
	}

	return promos;
}
