import { InterfaceType } from "react-native-star-io10";

// === STAGING SCHEMA INTERFACES (PRIMARY) ===
// These interfaces match the staging schema structure and are the primary data format

/**
 * Primary menu item interface matching staging schema structure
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
    price: number;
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
      upcharge_price?: number;
      component: ComponentData;
    }>;
  }>;
}

/**
 * Primary category interface matching staging schema
 */
export interface CategoryData {
  category_id: number;
  franchise_id: number;
  name: string;
}

/**
 * Primary customer interface matching staging schema
 */
export interface CustomerData {
  customer_id?: number;
  first_name?: string;
  last_name?: string;
  phone_number: string; // Always required as primary key
  email?: string; // Optional
  points?: number;
}

/**
 * Component data matching staging schema
 */
export interface ComponentData {
  component_id: number;
  name: string;
  component_type_id: number;
  serving_weight: number;
  in_container: boolean;
  price_per_serving: number; // Price in cents
  franchise_id: number;
}

/**
 * Component selection for cart items
 */
export interface ComponentSelection {
  component_id: number;
  component_name: string;
  quantity: number;
  price: number; // Price in cents
}

/**
 * Cart item data structure for staging schema
 */
export interface CartItemData {
  base_item_id: number;
  item_name: string;
  quantity: number;
  base_price: number; // Price in cents
  comments?: string;
  components: ComponentSelection[];
}

/**
 * Complete cart data structure
 */
export interface CartData {
  items: CartItemData[];
}

/**
 * Ordered item structure that matches how items are stored in orders
 */
export interface OrderedItem {
  ordered_item_id: number;
  comments: string | null;
  quantity: number;
  name: string;
  price: number;
  base_item_id: number; // Changed from item_id to base_item_id
  modifications: Modification[];
  category_id: number;
  image?: string[];
}

// === LEGACY INTERFACES (DEPRECATED) ===
// These exist for backward compatibility during transition

/**
 * @deprecated Use MenuItemData instead - this matches staging schema
 * Legacy menu item format - being phased out
 */
export interface MenuItemDataLegacy {
  item_id?: number;
  franchise_id: number;
  name: string;
  price: number;
  ingredients?: any; // or a more specific type if known
  item_status_id: number;
  category_id: number;
  image?: string[];
}

/**
 * @deprecated Use CartItemData instead
 * Legacy cart item structure
 */
export interface CartItemDataStaging {
  item_id: number;
  item_name: string;
  quantity: number;
  base_price: number; // Price in cents
  comments?: string;
  components: ComponentSelection[];
}

/**
 * @deprecated Use CartData instead
 * Legacy cart data structure
 */
export interface CartDataStaging {
  items: CartItemDataStaging[];
}

/**
 * @deprecated Use CustomerData instead
 * Legacy customer data structure
 */
export interface CustomerDataStaging {
  customer_id?: number;
  first_name?: string;
  last_name?: string;
  phone_number: string; // Always required as primary key
  email?: string; // Optional
  points?: number;
}

// === SHARED INTERFACES ===
// These interfaces are used across the system

export interface Modification {
  modification_id: number;
  modification: string;
  price: number;
  category_id?: number;
  item_id?: number;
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

// Default export for expo-router
export default {
  // Export an empty object to satisfy expo-router's requirement for default exports
};
