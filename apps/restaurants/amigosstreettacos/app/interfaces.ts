import { Json } from "@/database.types";

export interface CartState {
  value: OrderedItemData[];
  customer: {
    first_name: string;
    last_name: string;
    phone: string;
    email: string;
  };
}

export interface PopularityItem {
  item_id: number;
  total_quantity: number;
  items: MenuItemData; // Matches the items table structure
}

//Interface for promotions
export interface PromotionData {
  id: number; // Unique identifier for the promotion
  name: string; // Promo code (e.g., "SUMMER50")
  description?: string; // Optional human-readable description of the promo
  promotion_type_id: number; // Type of discount
  discount_value: number; // Value of the discount (percentage or fixed amount)
  start_date: string; // ISO string format (e.g., "2025-03-08T00:00:00Z")
  end_date: string; // ISO string format
  franchise_id?: number; // Nullable: If set, applies to all locations under this franchise
  location_id?: number; // Nullable: If set, applies to this specific location
  item_id?: number; // Nullable: If set, applies to this specific item
  customer_id?: number; // Nullable: If set, applies only to this customer
}

export interface PromotionTypes {
  id: number; // Unique identifier for the promotion
  promotion_type_id: "percentage" | "fixed"; // Type of discount
}

// Selection types for rule-based ordering (matching backend structure)
export interface Selection {
  type: "item" | "component";
  name: string;
  id: number; // item_id or component_id based on type
  quantity: number;
  upcharge: number;
}

export interface RuleSelection {
  rule_id: number;
  rule?: Rule;
  selections: Selection[];
}

export interface OrderedItemData {
  item_name: string;
  item_id: number;
  price: number;
  quantity: number;
  components: ComponentSelection[];
  comments: string;
  selections?: RuleSelection[]; // Track rule-based selections for database insertion
}

// New component-based system interfaces
export interface ComponentSelection {
  component_id: number;
  component_name: string;
  quantity: number;
  price: number; // Price in cents
  upcharge_price?: number; // Additional price in cents
  group_name?: string; // The rule group this component belongs to (e.g., "Add Toppings")
  quantity_servings?: number; // Align with kiosk defaults
  type?: "default" | "addon"; // Track origin of the component on the item
}

export interface Rule {
  rule_id: number;
  group_name: string; // "Choose your flavor", "Select Two Sides"
  min_selection: number;
  max_selection: number;
  included_quantity: number; // How many are free with base price
  item_id?: number; // Optional: specific item this rule applies to
  category_id?: number; // Optional: specific category this rule applies to
  items?: RuleItem[]; // Optional: specific items this rule applies to
  components: RuleComponent[];
}

export interface RuleItem {
  item_id: number;
  name: string;
  upcharge_price: number; // Additional cost beyond included quantity
}

export interface RuleComponent {
  component_id: number;
  component_name: string;
  name?: string;
  quantity?: number;
  upcharge_price: number; // Price in cents
}

export interface RuleItem {
  item_id: number;
  name: string;
  quantity?: number;
  upcharge_price: number;
}

export interface Component {
  component_id: number;
  name: string;
  price_per_serving: number; // Price in cents
  serving_weight?: number;
  component_type_id?: number;
  servings_per_item?: number;
  is_base?: boolean;
  item_id?: number;
}

// Legacy modification interface for backward compatibility (will be removed)
export interface ModificationData {
  modification_id: number;
  modification: string;
  location_id: number;
  price: number;
  modifications_per_category: { category_id: number }[];
  item_id: number;
}

export interface MenuItemData {
  base_item_id: number;
  item_id: number;
  name: string;
  price: number;
  status_id: number;
  category_id: number; // get this from corresponding base item that references the category_id FK
  rules?: Rule[]; // New: rules for this item
  components?: Component[];
}

export interface CategoryData {
  category_id: number;
  name: string;
  location_id: number;
}

export interface PostData {
  customer_first_name: string;
  customer_last_name: string;
  email: string;
  phone_number: string | null;
  location_id: number;
  time_requested: number | null;
  location: string | null;
  is_pickup: boolean;
  status_id: number;
  cart: OrderedItemData[];
  customer_id: number;
  promotion_id: number | null;
}

export interface CustomerData {
  customer_id: number;
  first_name: string;
  last_name: string;
  email: string;
  points: number;
  phone_number: string;
}



// from transition schema
export interface LocationData {
  location_id: number;
  name: string;
  force_close: boolean;
  monday_open: string | null;
  monday_close: string | null;
  tuesday_open: string | null;
  tuesday_close: string | null;
  wednesday_open: string | null;
  wednesday_close: string | null;
  thursday_open: string | null;
  thursday_close: string | null;
  friday_open: string | null;
  friday_close: string | null;
  saturday_open: string | null;
  saturday_close: string | null;
  sunday_open: string | null;
  sunday_close: string | null;
}
