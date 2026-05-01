import { SupabaseClient } from "@supabase/supabase-js";
import { Charge, Order, OrderItem, Promotion } from "../interfaces";
import { supabase as defaultSupabase } from "./supabase";
import { calculatePromoDiscount } from "./orderUtils";

export { isPromotionScheduleActive, calculatePromoDiscount, getPromotionDescription } from "./orderUtils";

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
	const websiteMarkupCents = Math.floor(discountedSubtotalCents * SERVICE_FEE_RATE);
	const taxCents = Math.round(discountedSubtotalCents * TAX_RATE);
	return discountedSubtotalCents + websiteMarkupCents + taxCents;
}

export function calculateOrderTotal(order: Order) {
	const subtotal = order.items.reduce((total, item) => {
		// Calculate base item price
		const basePrice = item.price;

		// Add selection upcharges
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
	// Calculate base item price
	const basePrice = item.price || 0; // if there are no items i guess

	// Add selection upcharges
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

export async function getPromoDiscount(
	amount: number,
	order: Order,
	supabaseOverride?: SupabaseClient,
): Promise<{ promo?: Promotion; discount: number }> {
	const supabase = supabaseOverride || defaultSupabase;

	// 1. Get franchise_id from location_id
	const { data: locationData, error: locationError } = await supabase
		.from("locations")
		.select("franchise_id")
		.eq("location_id", order.location_id)
		.single();

	if (locationError || !locationData) {
		console.error("Error fetching franchise_id for location:", locationError);
		return { discount: 0 };
	}

	if (order.method_id === 3) {
		return { discount: 0 }; // skip promo code for pos orders
	}

	console.log("locationData", JSON.stringify(locationData, null, 2));
	const franchiseId = locationData.franchise_id;

	// 2. Collect all promotion candidates
	const candidates: Promotion[] = [];


	console.log("there exists a promo code", order.promo_code);
	const { data: manualPromo, error: manualError } = await supabase
		.from("promotions")
		.select("*")
		.eq("promo_code", order.promo_code)
		.eq("franchise_id", franchiseId)
		.eq("is_active", true)
		.single();

	if (!manualError && manualPromo) {
		console.log("manualPromo", JSON.stringify(manualPromo, null, 2));
		candidates.push(manualPromo as Promotion);
	}


	// 2b. Fetch automatic promotions
	const { data: autoPromos, error: autoError } = await supabase
		.from("promotions")
		.select("*")
		.eq("is_active", true)
		.eq("franchise_id", franchiseId)
		.eq("is_automatic", true);

	if (!autoError && autoPromos) {
		console.log("autoPromos", JSON.stringify(autoPromos, null, 2));
		const nowDate = new Date();

		// Filter automatic promotions (date validity and location matching)
		const filteredAutoPromos = autoPromos?.filter((promo: any) => {
			// Check date validity
			console.log(
				"checking date validity. start date",
				promo.start_date,
				"end date",
				promo.end_date,
			);
			if (promo.start_date) {
				const startDate = new Date(promo.start_date);
				if (startDate > nowDate) return false;
				console.log("start date is in the future");
			}
			if (promo.end_date) {
				const endDate = new Date(promo.end_date);
				if (endDate < nowDate) return false;
				console.log("end date is in the past");
			}

			// Check location (global (null) or matching)
			if (
				promo.location_id !== null &&
				promo.location_id !== order.location_id
			) {
				console.log("location mismatch");
				return false;
			}

			console.log("all checks passed");
			return true;
		});

		candidates.push(...(filteredAutoPromos as Promotion[]));
		console.log("candidates", JSON.stringify(candidates, null, 2));
	}

	console.log("autoPromos result:", autoPromos, "error:", autoError);

	// 3. Evaluate all candidates and find the best discount
	let bestPromo: Promotion | undefined;
	let bestDiscount = 0;

	console.log("best promo", bestPromo)

	for (const promo of candidates) {
		console.log("for loop promo", JSON.stringify(promo, null, 2));
		const discount = calculatePromoDiscount(promo, amount, order.location_id);
		console.log("discount", discount);
		if (discount > bestDiscount) {
			bestDiscount = discount;
			bestPromo = promo;
		}
	}

	return {
		promo: bestPromo,
		discount: bestDiscount,
	};
}
