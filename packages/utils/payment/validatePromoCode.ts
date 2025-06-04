import type { SupabaseClient } from "@supabase/supabase-js";
import type { PromoValidationResult, PromotionData } from "@zorgo/shared";

export async function validatePromoCode(
  supabase: SupabaseClient,
  promoCode: string,
  locationId?: number,
  itemIds?: number[]
): Promise<PromoValidationResult> {
  if (!promoCode) {
    return { valid: false, promotion: undefined };
  }

  const currentDate = new Date().toISOString();

  const { data: promo, error } = await supabase
    .from("promotions")
    .select("*")
    .eq("name", promoCode)
    .eq("franchise_id", process.env.NEXT_PUBLIC_FRANCHISE_ID!)
    .lte("start_date", currentDate)
    .gte("end_date", currentDate)
    .order("start_date", { ascending: false })
    .limit(1)
    .single();

  if (error || !promo) {
    return {
      valid: false,
      message: error?.message || "Invalid or expired promo code.",
    };
  }

  // Type assertion to ensure we have the correct shape
  const promotion = promo as PromotionData;

  if (promotion.location_id && promotion.location_id !== locationId) {
    return {
      valid: false,
      message: "This promo code is not valid at this location.",
    };
  }
  if (promotion.item_id && (!itemIds || !itemIds.includes(promotion.item_id))) {
    return {
      valid: false,
      message: "This promo code does not apply to the selected items.",
    };
  }
  if (!promotion.promotion_type_id || promotion.discount_value <= 0) {
    return { valid: false, message: "Invalid promotion details." };
  }

  return {
    valid: true,
    message: "Promo code applied successfully!",
    promotion,
  };
}
