import { getDay, isAfter, isBefore, parse, startOfDay } from "date-fns";
import { Charge, Order, OrderItem, Promotion, Platforms } from "../interfaces";
import { CHARGE_STATUSES, ORDER_STORE_CONSTANTS } from "../constants";
import { getOrderMethod } from "./orderUtils";

/**
 * Sigmoid bulk discount — returns the discounted price for a given quantity.
 * Formula: max / (1 + e^(-steepness * (quantity - midpoint)))
 * At fullDiscountAt, the discount is ~99% of maxPercentOff.
 */
export function calculateBulkDiscount(
	price: number,
	quantity: number,
	maxPercentOff: number,
	fullDiscountAt: number,
): number {
	const m = fullDiscountAt / 2;
	const k = Math.log(99) / (fullDiscountAt - m);
	const raw = 1 / (1 + Math.exp(-k * (quantity - m)));
	const min = 1 / (1 + Math.exp(k * m));
	const normalized = (raw - min) / (1 - min);
	return price * (1 - maxPercentOff * normalized);
}

export interface AppliedItemPromotionDiscount {
	itemIndex: number;
	itemId: number;
	promotionId: number;
	discount: number;
}

export const TAX_RATE = 0.06;

// Application fee rates — what Zorgo takes via Stripe application_fee_amount
const KIOSK_FLAT_FEE = 25;
const WEBSITE_CATERING_APP_FEE_RATE = 0.03; // 3% to owner, no customer markup
const WEBSITE_APP_FEE_RATE = 0.04;          // 2% customer markup + 2% to owner
const DEFAULT_APP_FEE_RATE = 0.02;

// Customer-visible service fee rates — what appears as a fee on the checkout UI
const WEBSITE_CUSTOMER_FEE_RATE = 0.02;         // 2% markup shown to customer on non-catering website orders
const WEBSITE_CATERING_CUSTOMER_FEE_RATE = 0.015; // 1.5% of the 3% catering fee borne by the customer

/**
 * Customer-visible service fee — what appears as a fee line on checkout.
 * Website non-catering: 2% markup the customer pays.
 * Website catering: 1.5% (half of the 3% catering application fee).
 * Everything else: 0 (Stripe application fee is a separate backend concern).
 */
export function calculateCustomerServiceFee(
	amount: number,
	methodId: number,
	isCatering: boolean = false,
): number {
	if (methodId !== 2) return 0;
	return isCatering
		? Math.floor(WEBSITE_CATERING_CUSTOMER_FEE_RATE * amount)
		: Math.floor(WEBSITE_CUSTOMER_FEE_RATE * amount);
}

/**
 * Delivery fee in cents for an order, or 0 when it isn't a delivery order.
 * Reads the flat fee from the franchise's delivery config.
 */
// ponytail: flat fee only. `cents_per_mile` exists in DeliveryConfig but stays unwired
// because per-mile pricing needs the customer's coordinates persisted on the order, and
// today we only store `delivery_address` as free text. Wire it up when the order carries
// lat/lng — the haversine helper in orderUtils already computes the miles.
export function calculateDeliveryFee(
	order: Pick<Order, "type_id">,
	config: { delivery_fee_cents?: number | null } | null | undefined,
): number {
	if (order.type_id !== ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY) return 0;
	return config?.delivery_fee_cents ?? 0;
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
}: {
	order: Partial<Order> & { items: OrderItem[] };
}) {
	return order.items
		.filter((item) => item.status !== "removed")
		.reduce((total, item) => total + calculateItemPrice(item), 0);
}

export function calculateOrderTotal(
	order: Order,
	selectedTip?: number,
): number {
	const subtotal = calculateOrderSubtotal({ order });
	const tax = calculateTax(subtotal);
	const serviceFee = calculateCustomerServiceFee(subtotal, order.method_id, order.is_catering ?? false);
	const tip = selectedTip ?? calculateTip(order);
	return subtotal + tax + serviceFee + (order.delivery_fee ?? 0) + tip;
}

/**
 * Customer-facing charge breakdown. Use this as the single source of truth
 * for what the customer sees and what gets stored on the Charge record.
 */
export function calculateCharges(order: Order, promotion?: Promotion): Charge {
	const subtotal = calculateOrderSubtotal({ order });
	const { discount } = resolveCartDiscount(order, promotion);
	const discountedSubtotal = subtotal - discount;
	const tax = calculateTax(discountedSubtotal);
	const service_fee = calculateCustomerServiceFee(
		discountedSubtotal,
		order.method_id,
		order.is_catering ?? false,
	);
	const delivery_fee = order.delivery_fee ?? 0;
	const total = discountedSubtotal + tax + service_fee + delivery_fee;
	return { subtotal, tax, service_fee, delivery_fee, discount, total };
}

export function calculateTip(order: Order): number {
	return order.charges.reduce((acc, charge) => acc + (charge.tip || 0), 0);
}

/**
 * Stripe application_fee_amount — what Zorgo takes from the restaurant's payout.
 * Not shown to the customer; use calculateCustomerServiceFee for display.
 */
export function calculateApplicationFee(
	amount: number,
	methodId: number,
	isCatering: boolean = false,
): number {
	switch (methodId) {
		case 1: // Kiosk
			return KIOSK_FLAT_FEE;
		case 2: // Website
			return Math.floor(
				(isCatering ? WEBSITE_CATERING_APP_FEE_RATE : WEBSITE_APP_FEE_RATE) * amount,
			);
		default: // POS, etc.
			return Math.floor(DEFAULT_APP_FEE_RATE * amount);
	}
}

// PostgREST returns numeric columns as strings; strict `=== 1` drops every charge
// and reports a fully-paid order as unpaid.
export function getSuccessfulCharges(charges: Charge[]): Charge[] {
	return (charges ?? []).filter(
		(c) => Number(c.charge_status) === CHARGE_STATUSES.SUCCESS,
	);
}

// Tips are excluded — a tip is money for the server, not payment toward the food,
// so it never reduces what the customer still owes.
export function getAmountAlreadyPaid(charges: Charge[]): number {
	return getSuccessfulCharges(charges).reduce(
		(sum, c) => sum + (Number(c.total ?? 0) - Number(c.tip ?? 0)),
		0,
	);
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
				delivery_fee: (acc.delivery_fee || 0) + (charge.delivery_fee || 0),
				total: acc.total + charge.total,
			};
		},
		{
			subtotal: 0,
			tax: 0,
			tip: 0,
			discount: 0,
			service_fee: 0,
			delivery_fee: 0,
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

	// Catering-only gate
	const orderIsCatering = order.is_catering || order.items.some((i) => i.is_catering);
	if (promo.is_catering_only && !orderIsCatering) return 0;

	// 2. Validate Order-Level Minimums
	const cartSubtotal = calculateOrderSubtotal({ order });
	if (promo.min_purchase_amount && cartSubtotal < promo.min_purchase_amount)
		return 0;

	const cartQuantity = order.items.reduce(
		(sum, item) => sum + item.quantity,
		0,
	);
	// Catering bulk discount promos use sigmoid across all quantities — skip hard gate
	const isBulkDiscount = promo.is_catering_only && promo.min_purchase_quantity;
	if (!isBulkDiscount && promo.min_purchase_quantity && cartQuantity < promo.min_purchase_quantity) {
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
	if (isBulkDiscount && promo.promotion_type_id === 1) {
		// Catering bulk discount: sigmoid curve where min_purchase_quantity is the fullDiscountAt param
		const eligibleQuantity = eligibleItems.reduce((sum, item) => sum + item.quantity, 0);
		const discountedTotal = calculateBulkDiscount(
			targetSubtotal,
			eligibleQuantity,
			promo.discount_value / 100,
			promo.min_purchase_quantity!,
		);
		discount = targetSubtotal - discountedTotal;
	} else if (promo.promotion_type_id === 1) {
		// Percent Off
		discount = targetSubtotal * (promo.discount_value / 100);
	} else if (promo.promotion_type_id === 2) {
		// Fixed Amount Off
		discount = promo.discount_value;
	}

	return Math.min(Math.floor(discount), targetSubtotal);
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

/**
 * Resolves the display name and discount amount for the active cart promotion.
 * Handles both order-level promos (selectedPromotion) and item-level promos (discount_amount on items).
 */
export function resolveCartDiscount(
	order: Partial<Order> & { items: OrderItem[] },
	selectedPromotion: Promotion | undefined,
	currentDate: Date = new Date(),
): { name?: string; discount: number } {
	if (selectedPromotion) {
		try {
			const discount = calculatePromoDiscount(
				selectedPromotion,
				order,
				currentDate,
			);
			return { name: selectedPromotion.name, discount };
		} catch {
			return { name: selectedPromotion.name, discount: 0 };
		}
	}

	const itemDiscount = order.items.reduce(
		(sum, item) => sum + (item.discount_amount ?? 0),
		0,
	);
	if (itemDiscount > 0) {
		return { name: "Item discounts", discount: itemDiscount };
	}

	return { discount: 0 };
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
