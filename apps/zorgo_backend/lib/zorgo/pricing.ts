/**
 * Zorgo-specific pricing utilities used across multiple applications
 * These functions contain business logic specific to Zorgo's domain
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  OrderedItemData,
  PromoValidationResult,
  PromotionData,
  PromotionScheduleDetails,
} from "@zorgo";

/**
 * Extended promotion interface with schedule details
 * Uses flexible typing to accept raw database results from Supabase
 */
interface PromotionWithSchedule {
  schedule_details_json?: PromotionScheduleDetails;
  [key: string]: any;
}

/**
 * Validates if a promotion is active based on its schedule details
 * @param promo The promotion to validate
 * @param now The current date/time (defaults to now)
 * @returns true if the promotion is currently active based on schedule, false otherwise
 */
function isPromotionScheduleActive(promo: PromotionWithSchedule, now: Date = new Date()): boolean {
  const schedule = promo.schedule_details_json;
  
  // If no schedule details, promotion is always active (schedule-wise)
  if (!schedule) {
    return true;
  }

  // Validate day of week for weekly interval
  if (schedule.interval === "weekly" && schedule.days && schedule.days.length > 0) {
    const currentDay = now.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    if (!schedule.days.includes(currentDay)) {
      return false;
    }
  }

  // Validate time window (applies to all interval types)
  if (schedule.start_time || schedule.end_time) {
    const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    // If start_time is specified, current time must be >= start_time
    if (schedule.start_time && currentTime < schedule.start_time) {
      return false;
    }
    
    // If end_time is specified, current time must be < end_time
    if (schedule.end_time && currentTime >= schedule.end_time) {
      return false;
    }
  }

  return true;
}

export async function validatePromoCode(
  supabase: SupabaseClient,
  promoCode: string,
  franchiseId: number,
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
    .eq("franchise_id", franchiseId)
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

  // Validate schedule (day of week and time window)
  if (!isPromotionScheduleActive(promo)) {
    return {
      valid: false,
      message: "This promotion is not currently active based on its schedule.",
    };
  }

  return {
    valid: true,
    message: "Promo code applied successfully!",
    promotion,
  };
}

// Interface for the new staging cart structure
interface CartItemDataStaging {
  item_id: number;
  item_name: string;
  quantity: number;
  base_price: number; // Price in cents
  comments?: string;
  components: ComponentSelection[];
}

interface ComponentSelection {
  component_id: number;
  component_name: string;
  quantity: number; // legacy field
  price: number; // legacy price in cents
  // optional granular fields
  quantity_servings?: number;
  price_per_serving_at_order?: number;
  is_base_component?: boolean;
  upcharge_price?: number;
}

interface CartDataStaging {
  items: CartItemDataStaging[];
}

export async function validatePromoCodeStaging(
  supabase: SupabaseClient,
  promoCode: string,
  franchiseId: number,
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
    .eq("franchise_id", franchiseId)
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

  if (promo.location_id && promo.location_id !== locationId) {
    return {
      valid: false,
      message: "This promo code is not valid at this location.",
    };
  }
  if (promo.item_id && (!itemIds || !itemIds.includes(promo.item_id))) {
    return {
      valid: false,
      message: "This promo code does not apply to the selected items.",
    };
  }
  if (!promo.promotion_type_id || promo.discount_value <= 0) {
    return { valid: false, message: "Invalid promotion details." };
  }

  // Validate schedule (day of week and time window)
  if (!isPromotionScheduleActive(promo)) {
    return {
      valid: false,
      message: "This promotion is not currently active based on its schedule.",
    };
  }

  return {
    valid: true,
    message: "Promo code applied successfully!",
    promotion: promo,
  };
}

export async function calculateCartPriceStaging(
  supabase: SupabaseClient,
  cart: CartDataStaging,
  franchiseId: number,
  promoCode?: string
): Promise<number> {
  let amount = 0; // Base amount in cents
  try {
    // 1. Calculate cart total using the component-based structure
    for (const item of cart.items) {
      // Item base price is already in cents
      amount += item.quantity * item.base_price;

      // Add component prices (already in cents)
      for (const component of item.components) {
        if (!component.is_base_component) {
          const modPrice = component.upcharge_price
            ? component.upcharge_price + component.price // add upcharge to base price
            : component.price; // use base price
          amount += component.quantity * modPrice;
        }
      }
    }

    // 2. Apply promotion if promoCode is provided
    let discount = 0;
    if (promoCode) {
      // Fetch the promotion record from the promotions table
      const { valid, promotion, message } = await validatePromoCodeStaging(
        supabase,
        promoCode,
        franchiseId
      );

      if (!valid) {
        console.error("Error fetching promotion:", message);
      } else if (promotion) {
        // Validate the promotion's eligibility (date check, etc.)
        if (promotion.promotion_type_id === 1) {
          //percentage
          discount = amount * (promotion.discount_value / 100);
        } else if (promotion.promotion_type_id === 2) {
          //fixed
          discount = promotion.discount_value;
        }
      }
    }

    // 3. Compute the final amount (ensure it never drops below zero)
    const finalAmount = Math.max(amount - discount, 0);
    return finalAmount;
  } catch (err: any) {
    console.error("Error calculating cart price (staging):", err.message);
    throw new Error(`Error in calculateCartPriceStaging: ${err.message}`);
  }
}

export async function calculateCartPrice(
  supabase: SupabaseClient,
  cart: OrderedItemData[],
  franchiseId: number,
  promoCode?: string
): Promise<number> {
  let amount = 0; // Base amount in cents
  try {
    // 1. Fetch item prices
    const itemIds = cart.map((item) => item.item_id);
    const { data: itemsData, error: itemsError } = await supabase
      .from("items")
      .select("item_id, price")
      .in("item_id", itemIds);

    if (itemsError) {
      throw new Error(
        `Supabase error fetching item prices: ${itemsError.message}`
      );
    }
    if (!itemsData || itemsData.length === 0) {
      throw new Error("No items found for the given item IDs");
    }

    // Create a lookup for item prices (assumed to be in dollars)
    const itemPriceMap = new Map(
      itemsData.map((item: any) => [item.item_id, item.price])
    );

    // 2. Fetch modification prices
    let modificationPriceMap = new Map<number, number>();
    const modificationIds = cart
      .flatMap((item) => item.modifications || [])
      .map((mod) => mod.modification_id);

    if (modificationIds.length > 0) {
      const { data: modificationsData, error: modificationsError } =
        await supabase
          .from("modifications")
          .select("modification_id, price")
          .in("modification_id", modificationIds);

      if (modificationsError) {
        throw new Error(
          `Supabase error fetching modification prices: ${modificationsError.message}`
        );
      }
      if (!modificationsData || modificationsData.length === 0) {
        throw new Error(
          "No modifications found for the given modification IDs"
        );
      }

      // Create a lookup for modification prices (assumed to already be in cents)
      modificationPriceMap = new Map(
        modificationsData.map((mod: any) => [mod.modification_id, mod.price])
      );
    }

    // 3. Calculate the base amount (subtotal) in cents
    for (const item of cart) {
      const price = itemPriceMap.get(item.item_id);
      if (price === undefined) {
        throw new Error(`Price not found for item ID: ${item.item_id}`);
      }
      // Convert dollars to cents and multiply by quantity
      amount += item.quantity * price * 100;

      // Add the modifications (assumed to be in cents)
      for (const mod of item.modifications) {
        const modPrice = modificationPriceMap.get(mod.modification_id);
        if (modPrice === undefined) {
          throw new Error(
            `Price not found for modification ID: ${mod.modification_id}`
          );
        }
        amount += modPrice * item.quantity;
      }
    }

    // 4. Apply promotion if promoCode is provided
    let discount = 0;
    if (promoCode) {
      // Fetch the promotion record from the promotions table
      const { valid, promotion, message } = await validatePromoCode(
        supabase,
        promoCode,
        franchiseId
      );

      if (!valid) {
        console.error("Error fetching promotion:", message);
      } else if (promotion) {
        // Validate the promotion's eligibility (date check, etc.)
        if (promotion.promotion_type_id === 1) {
          //percentage
          discount = amount * (promotion.discount_value / 100);
        } else if (promotion.promotion_type_id === 2) {
          //fixed
          discount = promotion.discount_value;
        }
      }
    }

    // 5. Compute the final amount (ensure it never drops below zero)
    const finalAmount = Math.max(amount - discount, 0);
    return finalAmount;
  } catch (err: any) {
    console.error("Error calculating cart price:", err.message);
    throw new Error(`Error in calculateCartPrice: ${err.message}`);
  }
}
