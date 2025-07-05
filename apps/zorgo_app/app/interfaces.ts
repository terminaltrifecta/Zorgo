import { InterfaceType } from "react-native-star-io10";

// === STAGING SCHEMA INTERFACES ===
// These interfaces match the staging schema structure and are the primary data format for the app.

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
 * Component selection for cart items.
 */
export interface ComponentSelection {
  component_id: number;
  component_name: string;
  quantity: number;
  unit_price: number; // Price per unit in CENTS.
  total_price: number; // Total price for this selection in CENTS.
  rule_id: number;
  group_name: string;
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
 * Legacy OrderedItem interface for backwards compatibility.
 * This is gradually being replaced by CartItemData.
 */
export interface OrderedItem {
  ordered_item_id: number;
  comments: string | null;
  quantity: number;
  name: string;
  price: number;
  item_id: number;
  modifications: Modification[];
  category_id: number;
}

/**
 * Legacy Modification interface for backwards compatibility.
 * This is gradually being replaced by ComponentSelection.
 */
export interface Modification {
  modification_id: number;
  modification: string;
  price: number;
  category_id?: number;
}

export interface Order {
  order_id: number;
  items: OrderedItem[];
  time_placed: string;
  time_requested: number;
  order_status_id: number;
  location_id: number;
  customer: CustomerData;
}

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
