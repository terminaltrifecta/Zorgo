import { Promotion } from "@zorgo/universal";

export function renderDiscount(promotion: Promotion): string {
    if (promotion.promotion_type_id === 1) {
        return `${promotion.discount_value}%`;
    } else if (promotion.promotion_type_id === 2) {
        return `$${(promotion.discount_value).toFixed(2)}`;
    }
    return "";
}