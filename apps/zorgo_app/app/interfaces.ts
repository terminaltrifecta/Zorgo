import { InterfaceType } from "react-native-star-io10";

// Menu Interfaces
export interface Location {
  location_id: number;
  name: string;
  franchise_id: number;
  user_id: string;
  force_close?: boolean;
}

export interface Category {
  category_id: number;
  name: string;
}

export interface BaseItem {
  base_item_id: number;
  name: string;
  category_id: number;
  status_id?: number;
  // Price range calculated from associated items
}

export interface MenuItem {
  item_id: number;
  base_item_id: number;
  name: string;
  price: number;
  category_id: number;
  default_components: Component[];
  rules: Rule[];
}

// Component System
export interface Component {
  component_id: number;
  servings_per_item: number; // How many servings this provides to the item
  is_base: boolean; // Is this a default component?
  price_per_serving: number;
}

// Rule System - The heart of customization
export interface Rule {
  rule_id: number;
  group_name: string; // "Choose your flavor", "Select Two Sides"
  min_selection: number;
  max_selection: number;
  included_quantity: number; // How many are free with base price
  items?: RuleItem[]; // For item-based rules (sides, add-ons)
  components?: RuleComponent[]; // For component-based rules (flavors, toppings)
}

export interface RuleItem {
  item_id: number;
  name: string;
  upcharge_price: number; // Additional cost beyond included quantity
}

export interface RuleComponent {
  component_id: number;
  name: string;
  upcharge_price: number;
}

// Order Interfaces
export interface OrderItem {
  item_id: number;
  quantity: number;
  price: number; // Final calculated price
  components: OrderComponent[]; // All components (base + selected)
  selections: RuleSelection[]; // Track all rule-based selections
  attached_items?: OrderItem[]; // For combos or linked items
  notes?: string;
}

export interface OrderComponent extends Component {
  rule_id?: number; // Which rule added this component
  upcharge?: number; // Any additional charge for this specific component
}

export interface RuleSelection {
  rule_id: number;
  selections: Selection[];
}

export interface Selection {
  type: "item" | "component";
  id: number; // item_id or component_id based on type
  quantity: number; // Handles multiple of same selection
  upcharge: number; // Track individual upcharges
}

export interface Customer {
  customer_id?: number;
  first_name: string;
  last_name: string;
  phone: string;
  email?: string;
}

export interface Order {
  customer: Customer;
  location_id: number;
  method_id: number; // kiosk, pos, etc
  type_id: number; // delivery, pickup, dine-in
  items: OrderItem[];
  requested_time?: number; // Unix timestamp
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

/**
 * DEPRECATED - kept only for legacy form components that haven't yet migrated.
 * Will be removed in future cleanup.
 */
export interface Modification {
  modification_id: number;
  modification: string;
  price: number;
  category_id?: number;
}
