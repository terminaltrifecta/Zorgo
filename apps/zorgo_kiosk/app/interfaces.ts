import { InterfaceType } from "react-native-star-io10";

// === STAGING SCHEMA INTERFACES ===
// These interfaces match the staging schema structure and are the primary data format for the kiosk.

/**
 * Primary menu item interface matching staging schema structure.
 * This is the main data structure for menu items fetched from the backend.
 */
export interface MenuItemData {
  base_item_id: number;
  franchise_id: number;
  name: string;
  category_id: number;
  status_id: number;
  variants: Array<{
    item_id: number;
    base_item_id: number;
    name: string;
    price: number; // Price in DOLLARS for UI display, converted from cents.
    status_id: number;
    image?: string[];
  }>;
  rules: Array<{
    rule_id: number;
    category_id?: number;
    item_id?: number;
    group_name: string;
    min_selection: number;
    max_selection: number;
    included_quantity: number;
    options: Array<{
      option_id: number;
      rule_id: number;
      component_id: number;
      upcharge_price?: number; // Price in CENTS.
      component: ComponentData;
    }>;
  }>;
}

/**
 * Primary category interface matching staging schema.
 */
export interface CategoryData {
  category_id: number;
  franchise_id: number;
  name: string;
}

/**
 * Primary customer interface matching staging schema.
 */
export interface CustomerData {
  customer_id?: number;
  first_name?: string;
  last_name?: string;
  phone_number: string; // Always required as primary key.
  email?: string;
  points?: number;
  ml_user_id?: string; // ML API user ID for recommendations
  ml_recommendations?: Array<{
    item_id: number;
    name: string;
    description: string;
    price: number;
    category: string;
    image_url?: string;
    is_available: boolean;
    nutritional_info?: any;
    recommendation_score: number;
  }>;
  ml_cache_status?: 'hit' | 'miss' | 'fallback';
}

/**
 * Component data matching staging schema.
 */
export interface ComponentData {
  component_id: number;
  name: string;
  component_type_id: number;
  serving_weight: number;
  in_container: boolean;
  price_per_serving: number; // Price in CENTS.
  franchise_id: number;
}

/**
 * Represents a component selected by the user for a cart item.
 */
export interface ComponentSelection {
  component_id: number;
  component_name: string;
  quantity: number;
  price: number; // Price in CENTS.
}

/**
 * The definitive cart item data structure for the staging schema.
 * This is used for the shopping cart (`workingOrder`) in the Redux state.
 */
export interface CartItemData {
  stagingOrderItemId: number; // A client-side unique ID for cart management.
  base_item_id: number;
  item_id?: number; // specific variant item id (staging.items.item_id)
  item_name: string;
  quantity: number;
  base_price: number; // Base price of the item in CENTS.
  comments?: string;
  components: ComponentSelection[];
  // For UI display purposes
  image?: string[];
  category_id: number;
}

/**
 * Complete cart data structure.
 */
export interface CartData {
  items: CartItemData[];
}

// === SHARED & UTILITY INTERFACES ===

export interface Location {
  location_id: number;
  name: string;
  franchise_id: number | null;
  user_id: string;
  force_close: boolean;
}

export interface User {
  user_id: string;
  first_name: string;
  last_name: string;
  phone_number: number;
  admin: boolean;
  pin: number;
}

export interface PromotionData {
  id?: number | null;
  created_at: string;
  name: string;
  description: string | null;
  promotion_type_id: number;
  discount_value: number;
  start_date: Date;
  end_date: Date;
  franchise_id: number | null;
  location_id?: number | null;
  item_id: number | null;
  customer_id: number | null;
}

export interface Printer {
  id: string; // Unique identifier for the printer (e.g., MAC address, IP)
  name: string; // Display name for the printer
  interfaceType: InterfaceType; // Connection type (Bluetooth, LAN, USB)
  model: string; // Printer model name
  status: "available" | "offline" | "error" | "printing"; // Current printer status
  ipAddress?: string; // Optional IP address for network printers
  macAddress?: string; // Optional MAC address
  errorMessage?: string; // Optional error message if status is 'error'
}

export interface PrinterSettings {
  interfaceType: InterfaceType | string;
  identifier: string;
}

// Default export for expo-router
export default {
  // Export an empty object to satisfy expo-router's requirement for default exports
};
