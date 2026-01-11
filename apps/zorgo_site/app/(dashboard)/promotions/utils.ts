import { Promotion } from "@zorgo/universal";

export function renderDiscount(promotion: Promotion): string {
	if (promotion.promotion_type_id === 1) {
		return `${promotion.discount_value}% off`;
	} else if (promotion.promotion_type_id === 2) {
		// discount_value is stored in cents, convert to dollars for display
		const dollars = promotion.discount_value / 100;
		return `$${dollars.toFixed(2)} off`;
	}
	return "";
}
