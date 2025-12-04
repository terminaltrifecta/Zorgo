import { supabase } from "@zorgo/universal/utils/supabase";
import type { Promotion } from "@zorgo/universal/interfaces";
import { getPromoDiscount } from "@zorgo/universal/utils/priceUtils";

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
  }
};

