import { getDay, isAfter, isBefore, parse, startOfDay } from "date-fns";
import { Charge, Order, OrderItem, Promotion, Platforms } from "../interfaces";
import { getOrderMethod } from "./orderUtils";

export interface AppliedItemPromotionDiscount {
	itemIndex: number;
	itemId: number;
	promotionId: number;
	discount: number;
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

export function calculateItemPrice(
	item: OrderItem,
	useDisplay: boolean = false,
): number {
	const basePrice = useDisplay ? item.display_price || 0 : item.price || 0;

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

/**
 * Calculates the subtotal of an order, excluding *tax, service fee, tip, and discounts*.
 * @param order - The order to calculate the subtotal for
 * @returns Subtotal in cents
 */
export function calculateOrderSubtotal({
	order,
	useDiscount = false,
	currentDate,
	promotions,
}: {
	order: Partial<Order> & { items: OrderItem[] };
	useDiscount?: boolean;
	currentDate?: Date;
	promotions?: Promotion[];
}) {
	if (useDiscount && (!promotions || !currentDate)) {
		throw new Error(
			"Promotions and current date are required when calculating discounted subtotal.",
		);
	}

	const subtotal = order.items
		.filter((item) => item.status !== "removed")
		.reduce((total, item) => {
			return total + calculateItemPrice(item);
		}, 0);

	const discount = useDiscount
		? (calculateOrderDiscount({
				order,
				promotions: promotions!,
				currentDate: currentDate!,
			})?.discount ?? 0)
		: 0;

	return Math.floor(subtotal - discount) as number;
}

export function calculateOrderTotal(
	order: Order,
	selectedTip?: number,
	currentDate: Date = new Date(),
	promotions?: Promotion[],
): number {
	let total = 0;

	// calculates discounted subtotal
	const subtotal = calculateOrderSubtotal({
		order,
		useDiscount: true,
		promotions,
		currentDate,
	});

	const tax = calculateTax(subtotal);

	const serviceFee = calculateApplicationFee(subtotal, order.method_id);

	// if tip wasn't provided, infer it
	const tip = selectedTip ?? calculateTip(order);

	total = subtotal + tax + serviceFee + tip;

	return total;
}

export function calculateTip(order: Order): number {
	return order.charges.reduce((acc, charge) => acc + (charge.tip || 0), 0);
}

export function calculateApplicationFee(
	amount: number,
	methodId: number,
): number {
	// Method IDs: 1=kiosk, 2=website, 3=pos, etc.
	switch (methodId) {
		case 1:
			return 25;
		default:
			return Math.floor(0.04 * amount);
	}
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
	const cartSubtotal = calculateOrderSubtotal({ order });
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

/**
 * Calculates the discount of an order based on applied promotions. Uses order promotion if present, otherwise uses item promotions.
 * @param order - The order to calculate the discount for
 * @returns Discount in cents
 */
export function calculateOrderDiscount({
	order,
	promotions,
	currentDate,
	workingItem,
}: {
	order: Partial<Order> & { items: OrderItem[] };
	promotions: Promotion[];
	currentDate: Date;
	workingItem?: OrderItem;
}): { promotion: Promotion; discount: number } | null {
	let promotion: Promotion | null = null;
	let discount = 0;

	// 1. if a working item exists and has a promotion applied, use it
	if (workingItem?.applied_promo_id) {
		const promo = promotions.find((p) => p.id === workingItem.applied_promo_id);
		if (promo) {
			promotion = promo;
			discount = calculatePromoDiscount(promo, order, currentDate);
		}
	}

	// 2. if an order promo is selected, use it
	else if (order.promo_code) {
		const promo = promotions.find((p) => p.id === order.promo_code);
		if (promo) {
			promotion = promo;
			discount = calculatePromoDiscount(promo, order, currentDate);
		}
	}

	// 3. if no order promotion is selected BUT item promotions exist, use item promotions
	else if (order.items.some((item) => item.discount_amount)) {
		for (const item of order.items) {
			if (item.discount_amount) discount += item.discount_amount;
		}

		promotion = {
			name: "Item Promotions",
			discount_value: discount,
		} as Promotion;
	}

	return promotion && discount > 0 ? { promotion, discount } : null;
}

export type PromotionClass = "item" | "order" | "private";

/**
 * Classifies a promotion by how its discount is applied.
 * - "item"      → is_automatic + has discount_target_type; discount attaches to specific items
 * - "order"     → is_automatic + no discount_target_type; discount reduces the whole subtotal
 * - "private"→ !is_automatic; user-initiated, never auto-applied
 */
export function classifyPromotion(promo: Promotion): PromotionClass {
	if (!promo.is_automatic) return "private";
	return promo.discount_target_type ? "item" : "order";
}

/**
 * Finds the best automatic promotion (order-level or item-level) for the current cart.
 * Code-gated promos are excluded — they bypass this comparison entirely.
 *
 * Returns whichever approach yields the higher total discount:
 *   - { discount, orderPromo }   — a single order-wide promo won
 *   - { discount, itemDiscounts } — per-item promos won (best promo per item, unconditional or conditioned)
 *   - { discount: 0 }            — nothing qualifies
 */
export function getBestPromoDiscount(
	order: (Partial<Order> & { items: OrderItem[] }) | Order,
	activePromotions: Promotion[],
	currentDate: Date,
): {
	discount: number;
	orderPromo?: Promotion;
	itemDiscounts?: AppliedItemPromotionDiscount[];
} {
	if (!activePromotions.length) return { discount: 0 };

	// --- Best order-level promo ---
	let bestOrderPromo: Promotion | undefined;
	let orderDiscount = 0;

	for (const promo of activePromotions) {
		if (classifyPromotion(promo) !== "order") continue;
		const amount = calculatePromoDiscount(promo, order, currentDate);
		if (amount > orderDiscount) {
			orderDiscount = amount;
			bestOrderPromo = promo;
		}
	}

	// --- Best item promos (one per item, highest discount wins — unconditional + conditioned) ---
	const activeItems = order.items.filter((i) => i.status !== "removed");
	const itemPromos = activePromotions.filter(
		(p) => classifyPromotion(p) === "item",
	);
	const bestItemDiscounts: AppliedItemPromotionDiscount[] = [];

	if (itemPromos.length > 0) {
		activeItems.forEach((item, itemIndex) => {
			let topDiscount = 0;
			let topPromoId: number | undefined;

			for (const promo of itemPromos) {
				const mockOrder = { ...order, items: [item] };
				const amount = calculatePromoDiscount(promo, mockOrder, currentDate);
				if (amount > topDiscount) {
					topDiscount = amount;
					topPromoId = promo.id;
				}
			}

			if (topDiscount > 0 && topPromoId !== undefined) {
				bestItemDiscounts.push({
					itemIndex,
					itemId: item.item_id,
					promotionId: topPromoId,
					discount: topDiscount,
				});
			}
		});
	}

	const totalItemDiscount = bestItemDiscounts.reduce(
		(sum, d) => sum + d.discount,
		0,
	);

	if (orderDiscount === 0 && totalItemDiscount === 0) return { discount: 0 };

	if (orderDiscount >= totalItemDiscount) {
		return { discount: orderDiscount, orderPromo: bestOrderPromo };
	}

	return { discount: totalItemDiscount, itemDiscounts: bestItemDiscounts };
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

export function calculateTax(subtotal: number) {
	return Math.round(subtotal * TAX_RATE); // eventually will be based off location
}
