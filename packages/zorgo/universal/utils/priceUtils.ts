import { getDay, isAfter, isBefore, parse, startOfDay } from "date-fns";
import {
	Charge,
	ItemVariant,
	Order,
	OrderItem,
	Promotion,
	Platforms,
	Rule,
} from "../interfaces";
import { PortionSchema } from "../schemas";
import { ruleOptionDefs } from "./menuUtils";
import { getOrderMethod } from "./orderUtils";
import { parsePortion, portionKey, weightedUpcharges } from "./portionUtils";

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
 * Delivery fee in cents: flat fee plus per-mile surcharge.
 *
 * Call only for delivery orders — deciding whether a fee applies is the caller's job.
 * `miles` is omitted when the address has no coordinates, in which case only the flat
 * fee applies (we can't measure a distance we don't have).
 */
export function calculateDeliveryFee(
	config:
		| { delivery_fee_cents?: number | null; cents_per_mile?: number | null }
		| null
		| undefined,
	miles?: number | null,
): number {
	const flat = config?.delivery_fee_cents ?? 0;
	const perMile = config?.cents_per_mile ?? 0;
	if (!perMile || miles == null) return flat;
	return flat + Math.round(perMile * miles);
}

/**
 * A line costs its base price plus what its rule selections upcharge, times
 * quantity. Components carry no price of their own — a component is priced by
 * the rule that offers it, so "extra cheese" costs whatever the Toppings rule
 * says on this item, and the recipe rows are free.
 */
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

export class PriceError extends Error {}

export interface PriceOptions {
	/**
	 * What to do with a line the menu can't price. `"throw"` at a trust boundary —
	 * the server takes no order it cannot price. `"drop"` when re-pricing a stored
	 * cart against a live menu, where an item pulled from the menu since yesterday
	 * should leave the cart, not break it.
	 */
	onUnpriceable?: "throw" | "drop";
}

/**
 * Rewrites every price on an order from the menu: the item's base price and each
 * selection's upcharge. Both arrive from the client and both are a suggestion —
 * `price` most of all, being the larger half of the line.
 *
 * Components hold no price. They are still checked against the menu and stripped
 * of any upcharge the client sent, so a recipe tweak can neither charge nor
 * discount.
 *
 * The menu decides what an item has: `variant.rules` are its rules and
 * `variant.components` its recipe, so anything citing what isn't there is
 * rejected rather than priced.
 *
 * Throws `PriceError` on anything unpriceable — an item not on the menu, a rule
 * or component not on that item, an option not on that rule, a portion on a rule
 * that can't be split, or a cut finer than the variant's scheme allows. Callers
 * at a trust boundary turn that into a 400.
 */
export function priceOrderItems(
	items: OrderItem[],
	menu: ItemVariant[],
	options: PriceOptions = {},
): OrderItem[] {
	const variantById = new Map(menu.map((v) => [v.item_id, v]));

	return items.flatMap((item) => {
		try {
			return [priceOrderItem(item, variantById.get(item.item_id), variantById)];
		} catch (error) {
			if (options.onUnpriceable === "drop" && error instanceof PriceError) return [];
			throw error;
		}
	});
}

function priceOrderItem(
	item: OrderItem,
	variant: ItemVariant | undefined,
	variantById: Map<number, ItemVariant>,
): OrderItem {
	if (!variant) throw new PriceError(`Item ${item.item_id} is not on the menu`);

	const ownRules = variant.rules ?? [];

	// A rule can offer an item as a pick ("choose a pita chip flavor"), and that
	// item can carry its own rule in turn ("choose its dip") — one level of
	// nesting, the same one `buildSubRuleGroups` resolves client-side. Both land
	// in the same flat `item.selections` array, so both must resolve here.
	const nestedRules = ownRules.flatMap((rule) =>
		(rule.items ?? []).flatMap((ruleItem) => variantById.get(ruleItem.item_id)?.rules ?? []),
	);

	const ruleById = new Map(
		[...ownRules, ...nestedRules].flatMap((r) =>
			r.rule_id != null ? [[r.rule_id, r] as const] : [],
		),
	);

	const menuComponents = new Map((variant.components ?? []).map((c) => [c.id, c]));

	return {
		...item,
		price: variant.price,
		components: (item.components ?? []).map((component) => {
			if (!menuComponents.has(component.id)) {
				throw new PriceError(
					`Component ${component.id} is not on item ${item.item_id}`,
				);
			}
			if (component.portion) assertPortionScheme(component.portion, variant);
			return { ...component, upcharge: 0 };
		}),
		selections: (item.selections ?? []).map((ruleSelection) => {
			const rule = ruleById.get(ruleSelection.rule_id);
			if (!rule) {
				throw new PriceError(
					`Rule ${ruleSelection.rule_id} does not apply to item ${item.item_id}`,
				);
			}

			const basePrices = new Map(
				ruleOptionDefs(rule).map((def) => [def.key, def.basePrice] as const),
			);

			const selections = ruleSelection.selections ?? [];
			for (const selection of selections) {
				const baseKey = `${selection.type}:${selection.id}`;
				if (!basePrices.has(baseKey)) {
					throw new PriceError(
						`Selection ${baseKey} is not an option on rule ${rule.rule_id}`,
					);
				}
				if (selection.portion) {
					assertPortionAllowed(selection.portion, rule, variant);
				}
			}

			// Order matters: included slots go to the options in the order the
			// customer picked them, same as the picker's own accounting.
			const keys = selections.map((s) => portionKey(`${s.type}:${s.id}`, s.portion));
			const charged = weightedUpcharges(
				keys,
				(baseKey) => basePrices.get(baseKey) ?? 0,
				rule.included_quantity ?? 0,
			);

			return {
				...ruleSelection,
				selections: selections.map((selection, i) => ({
					...selection,
					upcharge: charged.get(keys[i]!) ?? 0,
				})),
			};
		}),
	};
}

function assertPortionAllowed(portion: string, rule: Rule, variant: ItemVariant) {
	// A rule only splits if it says so — you can't have thin crust on one half.
	if (!rule.is_portionable) {
		throw new PriceError(`Rule ${rule.rule_id} cannot be portioned`);
	}
	assertPortionScheme(portion, variant);
}

/** The cut itself is legal for this variant — well-formed, and one the scheme allows. */
function assertPortionScheme(portion: string, variant: ItemVariant) {
	// parsePortion assumes a well-formed string; at a trust boundary it isn't one yet.
	if (!PortionSchema.safeParse(portion).success) {
		throw new PriceError(`Malformed portion ${portion}`);
	}
	const scheme = variant.portion_scheme;
	if (!scheme) {
		throw new PriceError(
			`Item ${variant.item_id} has no portion scheme, got portion ${portion}`,
		);
	}
	const { divisions } = parsePortion(portion);
	if (divisions < scheme.min_divisions || divisions > scheme.max_divisions) {
		throw new PriceError(
			`Portion ${portion} is outside the scheme's ${scheme.min_divisions}-${scheme.max_divisions} divisions`,
		);
	}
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

export interface ItemizedAddOn {
	name: string;
	/** The rule/group this selection came from, e.g. "Proteins". */
	groupName?: string;
	/** Per-unit upcharge in cents. 0 means included at no extra cost. */
	upcharge: number;
}

export interface ItemizedLine {
	name: string;
	quantity: number;
	/** The item's price before any selection upcharges. */
	basePrice: number;
	/** One unit priced the way the line is: base + selection upcharges. */
	unitPrice: number;
	/** unitPrice * quantity — equals calculateItemPrice(item). */
	lineTotal: number;
	/** true = catering per-guest line, false = catering add-on, null/undefined = plain item. */
	perPerson?: boolean | null;
	addOns: ItemizedAddOn[];
}

export interface ItemizedOrder {
	lines: ItemizedLine[];
	subtotal: number;
	discount: number;
	tax: number;
	serviceFee: number;
	deliveryFee: number;
	tip: number;
	/** What they were charged: charges.total + tip. */
	total: number;
}

/**
 * The receipt: every line with its add-ons, plus the charge breakdown.
 *
 * Catering and standard carts are the same shape — a list of items carrying
 * selections — so there is one loop, and `perPerson` only labels a line for the
 * UI rather than pricing it differently.
 *
 * Totals prefer the order's own settled charges — what was actually billed —
 * over `calculateCharges`, which reprices against the current menu. A placed
 * order's money is what Stripe took, not what today's menu would charge; an
 * un-charged cart (still in checkout) has nothing settled, so it still prices
 * itself live. Tip is passed in because it lives on the cart, not the order.
 */
export function itemizeOrder(
	order: Order,
	promotion?: Promotion,
	tip: number = 0,
): ItemizedOrder {
	const settled = getSuccessfulCharges(order.charges);
	const { subtotal, discount, tax, service_fee, delivery_fee, total } = settled.length
		? aggergateCharges(settled)
		: calculateCharges(order, promotion);

	return {
		// same exclusion calculateOrderSubtotal makes, or Σ lineTotal ≠ subtotal
		lines: order.items
			.filter((item) => item.status !== "removed")
			.map((item) => ({
				name: item.name,
				quantity: item.quantity,
				basePrice: item.price || 0,
				unitPrice: calculateItemPrice({ ...item, quantity: 1 }),
				lineTotal: calculateItemPrice(item),
				perPerson: item.per_person,
				addOns: (item.selections ?? []).flatMap((ruleSelection) =>
					ruleSelection.selections.map((selection) => ({
						name: selection.name,
						groupName: ruleSelection.group_name,
						upcharge: selection.upcharge,
					})),
				),
			})),
		subtotal,
		discount: discount ?? 0,
		tax,
		serviceFee: service_fee ?? 0,
		deliveryFee: delivery_fee ?? 0,
		tip,
		total: total + tip,
	};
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
		// Catering bulk discount: sigmoid curve where min_purchase_quantity is the fullDiscountAt param.
		// An order-wide one discounts the whole cart but is sized by headcount — the
		// per-person mains — so 40 cookies or 3 lemonade jugs don't move the rate.
		const counted = promo.discount_target_type
			? eligibleItems
			: eligibleItems.filter((item) => item.per_person && item.status !== "removed");
		const eligibleQuantity = counted.reduce((sum, item) => sum + item.quantity, 0);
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
