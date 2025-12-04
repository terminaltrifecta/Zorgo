import { SupabaseClient } from "@supabase/supabase-js";
import { Order, OrderItem, Promotion } from "../interfaces";
import { supabase } from "./supabase";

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

		console.log(
			`Item ${item.item_id}: base=${basePrice}, selections=${selectionsTotal}, total=${itemTotal}`
		);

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

export async function getPromoDiscount(
	amount: number,
	order: Order
): Promise<{promo?: Promotion, discount: number}> {
	
  if (!order.promo_code) {
		return {discount: 0};
	}

	// get the database object
	const { data: promo, error: promoError } = await supabase
		.from("promotions")
		.select("*")
		.eq("promo_code", order.promo_code)
		.eq("is_active", true)
		.single();

	// early end if there's an error or the promo code is not found
	if (promoError || !promo) {
		return {discount: 0};
	}

	const now = new Date();
	const start = new Date(promo.start_date);
	const end = new Date(promo.end_date);

	let isValid = true;

	if (start > now || end < now) isValid = false;
	if (promo.location_id && promo.location_id !== order.location_id)
		isValid = false;
	if (promo.min_purchase_amount && amount < promo.min_purchase_amount * 100)
		isValid = false;

	// end if there promo isn't valid
	if (!isValid) {
		return {discount: 0};
	}

	let discount = 0;

	if (promo.promotion_type_id === 1) {
		// Percentage
		discount = Math.floor(amount * (promo.discount_value / 100));
	} else if (promo.promotion_type_id === 2) {
		// Fixed
		discount = promo.discount_value * 100;
	}

	return {promo, discount};
}
