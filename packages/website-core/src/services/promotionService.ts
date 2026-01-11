import { supabase } from "@zorgo/universal/utils/supabase";
import type { Promotion } from "@zorgo/universal/interfaces";
import { getPromoDiscount } from "@zorgo/universal/utils/priceUtils";

export const promotionService = {
  getActivePromotions: async (franchiseId: number, locationId?: number): Promise<Promotion[]> => {
    // Fetch all active promotions for the franchise
    const { data, error } = await supabase
      .from("promotions")
      .select("*")
      .eq("is_active", true)
      .eq("franchise_id", franchiseId);

    if (error) {
      console.error("Error fetching promotions:", error);
      return [];
    }

    const nowDate = new Date();
    
    // Filter in-memory for robustness
    const filtered = (data || []).filter((promo: Promotion) => {
      // 1. Check Date Validity
      if (promo.start_date) {
        const startDate = new Date(promo.start_date);
        if (startDate > nowDate) return false;
      }
      if (promo.end_date) {
        const endDate = new Date(promo.end_date);
        if (endDate < nowDate) return false;
      }
      
      // 2. Check Automatic Status
      // We only want automatic promotions here
      if (!promo.is_automatic) {
          return false;
      }

      // 3. Check Location (Global (null) or Matching)
      if (promo.location_id !== null && locationId !== undefined) {
          if (promo.location_id !== locationId) {
              return false;
          }
      } else if (promo.location_id !== null && locationId === undefined) {
          // If we don't have a specific location, we only want global promos
          // (Or maybe we shouldn't be here if location is required)
          return false;
      }
      
      return true;
    });
    
    return filtered;
  },

  getPromotionByCode: async (code: string, franchiseId: number): Promise<Promotion | null> => {
    const { data, error } = await supabase
      .from("promotions")
      .select("*")
      .eq("promo_code", code)
      .eq("franchise_id", franchiseId)
      .eq("is_active", true)
      .single();

    if (error || !data) {
      return null;
    }
    
    return data as Promotion;
  }
};

