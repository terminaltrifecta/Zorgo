import { Charge, Order, OrderItem, Promotion, Platforms } from "../interfaces";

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

export function calculateOrderTotal(order: Order) {
	const subtotal = order.items.reduce((total, item) => {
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

export function mapOrderMethodToPlatforms(methodId: number): Platforms {
	switch (methodId) {
		case 1:
			return Platforms.Kiosk;
		case 2:
			return Platforms.Website;
		case 3:
			return Platforms.Pos;
		default:
			return Platforms.Website;
	}
}

/**
 * Computes discount in cents for one promotion given full order context and a reference timestamp.
 * Strictly pure: does not use `new Date()`.
 */
export function calculatePromoDiscount(
	promo: Promotion,
	order: Order,
	currentDate: Date,
): number {
	// 0. Preliminary Status Validations
	if (!promo.is_active) return 0;

	// Platform Validation
	const platform = mapOrderMethodToPlatforms(order.method_id);
	if (
		promo.platforms &&
		promo.platforms.length > 0 &&
		!promo.platforms.includes(platform)
	) {
		return 0;
	}

	// Location Validation
	if (promo.location_id !== null && promo.location_id !== order.location_id) {
		return 0;
	}

	// Date Range Validation
	if (promo.start_date && currentDate < new Date(promo.start_date)) return 0;
	if (promo.end_date && currentDate > new Date(promo.end_date)) return 0;

	// Schedule Validation (Intervals & Time Windows)
	if (promo.schedule_details_json) {
		const { interval, days, start_time, end_time } =
			promo.schedule_details_json;

		if (interval === "weekly" && days && !days.includes(currentDate.getDay())) {
			return 0;
		}

		if (start_time || end_time) {
			const currentMinutes =
				currentDate.getHours() * 60 + currentDate.getMinutes();

			if (start_time) {
				const [h, m] = start_time.split(":").map(Number);
				if (currentMinutes < h * 60 + m) return 0;
			}
			if (end_time) {
				const [h, m] = end_time.split(":").map(Number);
				if (currentMinutes > h * 60 + m) return 0;
			}
		}
	}

	// 1. Validate Order-Level Minimums
	const cartSubtotal = calculateOrderTotal(order);
	if (promo.min_purchase_amount && cartSubtotal < promo.min_purchase_amount)
		return 0;

	const cartQuantity = order.items.reduce((sum, item) => sum + item.quantity, 0);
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
				return promo.discount_target_ids!.includes(item.category_id || -1);
			}
			if (promo.discount_target_type === "item") {
				return promo.discount_target_ids!.includes(
					item.base_item_id || item.item_id,
				);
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

export function getBestPromoDiscount(
	order: Order,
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

