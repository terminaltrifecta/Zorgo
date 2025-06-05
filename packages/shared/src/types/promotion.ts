// Promotion and Discount Interfaces

export interface PromotionData {
  id: number;
  name: string;
  description?: string;
  promotion_type_id: number;
  discount_value: number;
  start_date: string;
  end_date: string;
  franchise_id?: number;
  location_id?: number;
  item_id?: number;
  customer_id?: number;
}

export interface PromotionTypes {
  id: number;
  promotion_type_id: "percentage" | "fixed";
}

export interface PromoValidationResult {
  valid: boolean;
  message?: string;
  promotion?: PromotionData;
}
