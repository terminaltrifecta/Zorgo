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
  defaultComponents: Component[];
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
  name?: string; // Item name (optional, for display)
  quantity: number;
  price: number; // Final calculated price
  components?: OrderComponent[]; // All components (base + selected)
  selections?: RuleSelection[]; // Track all rule-based selections
  attached_items?: OrderItem[]; // For combos or linked items
  comments?: string;
}

export interface OrderComponent extends Component {
  name?: string; // Component name (optional, for display)
  quantity_servings: number; // Actual quantity of this component in the order
  rule_id?: number; // Which rule added this component
  upcharge?: number; // Any additional charge for this specific component
  item_id?: number; // Which item this component belongs to
}

export interface RuleSelection {
  rule_id?: number; // Rule ID for tracking
  rule?: Rule; // Optional rule object
  selections: Selection[];
}

export interface Selection {
  type: "item" | "component";
  name: string;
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
  allow_marketing?: boolean;
}

export interface Order {
  customer: Customer;
  location_id: number;
  method_id: number; // kiosk, pos, etc
  type_id: number; // delivery, pickup, dine-in
  items: OrderItem[];
  requested_time?: number; // Unix timestamp
  promo_code?: string;
}

// Email Template Interfaces
export interface EmailOrderItem {
  name: string;
  quantity: number;
  basePrice: number;
  totalPrice: number;
  notes?: string;
  selections: EmailSelection[];
  attachedItems?: EmailOrderItem[];
}

export interface EmailSelection {
  ruleName: string;
  items: Array<{
    name: string;
    quantity: number;
    upcharge: number;
  }>;
}

export interface RestaurantInfo {
  name: string;
  locationName: string;
  logoUrl?: string;
  primaryColor?: string;
  address?: string;
  phone?: string;
}

export interface EmailTemplateProps {
  customerName: string;
  restaurant: RestaurantInfo;
  orderItems: EmailOrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  readyTime: string;
  orderNumber: string;
}
