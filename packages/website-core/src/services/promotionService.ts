import { supabase } from "@zorgo/universal/utils/supabase";
import type { Promotion } from "@zorgo/universal/interfaces";

export const promotionService = {
  getActivePromotions: async (locationId?: number): Promise<Promotion[]> => {
    const now = new Date().toISOString();
    
    let query = supabase
      .from("promotions")
      .select("*")
      .eq("is_active", true)
      .eq("private", false)
      .lte("start_date", now)
      .gte("end_date", now);

    if (locationId) {
        // If location is specified, get global promos OR location-specific promos
        query = query.or(`location_id.eq.${locationId},location_id.is.null`);
    } 
    // If location is NOT specified, we normally might want only global promos
    // But to show SOMETHING on the landing page, let's fetch global promos
    // (The previous logic query.is("location_id", null) was correct for strictly global)
    else {
        query = query.is("location_id", null);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching promotions:", error);
      return [];
    }
    
    return data as Promotion[];
  },

  validatePromo: async (code: string, orderTotal: number, locationId: number): Promise<{ isValid: boolean; promotion?: Promotion; error?: string; discountAmount?: number }> => {
    if (!code) return { isValid: false, error: "No code provided" };

    const { data, error } = await supabase
      .from("promotions")
      .select("*")
      .eq("promo_code", code)
      .eq("is_active", true)
      .single();

    if (error || !data) {
      return { isValid: false, error: "Invalid promo code" };
    }

    const promo = data as Promotion;
    const now = new Date();

    if (promo.start_date && new Date(promo.start_date) > now) {
       return { isValid: false, error: "Promotion not yet active" };
    }

    if (promo.end_date && new Date(promo.end_date) < now) {
       return { isValid: false, error: "Promotion expired" };
    }
    
    if (promo.location_id && promo.location_id !== locationId) {
        return { isValid: false, error: "Promotion not valid at this location" };
    }

    if (promo.min_purchase_amount) {
        const minCents = promo.min_purchase_amount * 100;
        if (orderTotal < minCents) {
             return { isValid: false, error: `Minimum purchase of $${promo.min_purchase_amount.toFixed(2)} required` };
        }
    }

    let discountAmount = 0;
    if (promo.promotion_type_id === 1) { // Percentage
        discountAmount = Math.floor(orderTotal * (promo.discount_value / 100));
    } else if (promo.promotion_type_id === 2) { // Fixed Amount
        discountAmount = promo.discount_value * 100;
        if (discountAmount > orderTotal) {
            discountAmount = orderTotal;
        }
    }
    
    return { isValid: true, promotion: promo, discountAmount };
  }
};

