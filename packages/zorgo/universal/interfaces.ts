// Conditionally import InterfaceType if star-io10 is available
type InterfaceType = any;

// Menu Interfaces
export interface Location {
    location_id: number;
    franchise_id: number;
    name: string;
    force_close?: boolean;
    
    // these are temporary and for the website to function properly
    stripe_account_id?: string;
    
    monday_open?: string;
    monday_close?: string;
    tuesday_open?: string;
    tuesday_close?: string;
    wednesday_open?: string;
    wednesday_close?: string;
    thursday_open?: string;
    thursday_close?: string;
    friday_open?: string;
    friday_close?: string;
    saturday_open?: string;
    saturday_close?: string;
    sunday_open?: string;
    sunday_close?: string;
}

export interface Category {
    category_id: number;
    name: string;
}

export interface BaseItem {
    base_item_id: number;
    category_id: number;
    name: string;
    status_id?: number;
}

// Individual item variant within a base item
export interface ItemVariant {
    item_id: number;
    name: string;
    price: number; // Price in cents
}

// Base menu item that can have multiple variants
export interface BaseMenuItem {
    base_item_id: number;
    category_id: number;
    franchise_id: number;
    name: string;
    items: ItemVariant[]; // Array of variants for this base item
}

// Legacy MenuItem interface - keeping for compatibility
export interface MenuItem extends BaseItem {
    item_id: number;
    item_name?: string;
    price: number;
    components: Component[];
    rules: Rule[];
}

// Component System
export interface Component {
    component_id: number;
    servings_per_item: number; // How many servings this provides to the item
    is_base: boolean; // Is this a default component?
    price_per_serving: number;
    component_type: number;
    serving_weight: number;
    name: string; // Component name for display
    item_id: number;
}

// Rule System - The heart of customization
export interface Rule {
    rule_id: number;
    category_id?: number;
    item_id?: number; // Rules are linked to specific items, not base_items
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
    quantity: number;
    upcharge_price: number; // Additional cost beyond included quantity
}

export interface RuleComponent {
    component_id: number;
    name: string;
    quantity: number;
    upcharge_price: number;
}

// Order Interfaces
export interface OrderItem {
    item_id: number;
    name?: string; // Add name field that was missing
    quantity: number;
    price?: number; // Final calculated price
    components?: OrderComponent[]; // All components (base + selected)
    selections?: RuleSelection[]; // Track all rule-based selections
    comments?: string;
}

export interface OrderComponent extends Component {
    quantity_servings: number;
    upcharge?: number;
    rule_id?: number;
}

export interface RuleSelection {
    group_name: string;
    rule_id: number;
    selections: Selection[];
}

export interface Selection {
    type: "item" | "component";
    id: number; // item_id or component_id based on type
    quantity: number; // Handles multiple of same selection
    upcharge: number; // Track individual upcharges
    serving_price?: number;
    name: string;
}

export interface SelectedItem {
    order_item_id: number;
    rule_id: number;
    quantity: number;
    upcharge_price: number;
    serving_price?: number;
    item_id: number;
  }
  
  export interface SelectedComponent {
    order_item_id: number;
    rule_id: number;
    quantity: number;
    upcharge_price: number;
    serving_price?: number;
    component_id: number;
  }  

export interface Customer {
    customer_id?: number;
    first_name: string;
    last_name: string;
    phone: string;
    email?: string;
}

export interface Order {
    order_id: number;
    customer: Customer;
    location_id: number;
    method_id: number; // kiosk, pos, etc
    type_id: number; // delivery, pickup, dine-in
    time_placed: Date; // Unix timestamp
    time_requested?: number;
    items: OrderItem[];
    order_status: number;
    promo_code?: string;
}

export interface Promotion {
    id: number;
    created_at: string;
    name: string;
    description?: string;
    discount_value: number;
    promotion_type_id: number;
    franchise_id?: number;
    location_id?: number;
    customer_group_id?: number;
    is_automatic: boolean;
    promo_code?: string;
    start_date?: string;
    end_date?: string;
    schedule_details_json?: any;
    min_purchase_amount?: number;
    min_purchase_quantity?: number;
    discount_target_type: string;
    discount_target_ids?: number[];
    is_active: boolean;
    max_purchase_amount?: number;
}


// Printer Interfaces

export interface Printer {
    printer_id: string; // printer's unique identifier
    interfaceType: InterfaceType; // Connection type (Bluetooth, LAN, USB)
    model?: string; // Printer model name
    mode: string; // kitchen, pos, kitchen + pos
}

export interface ReceiptTemplate {
    template_id: number;
    franchise_id: number;
    purpose: string;
    template_name: string;
    receipt_layout: ReceiptLayout[];
}

export interface ReceiptLayout {
    layout_id: number;
    template_id: number;
    component_id: number;
    display_order: number;
    properties: JSON;
}

export interface ReceiptComponent {
    component_id: number;
    component_type: string;
    name: string;
    default_properties: JSON;
}

export interface ReceiptComponentProps {
    order: Order;
    layout: ReceiptLayout; // contains the properties & metadata
    component: ReceiptComponent; // contains the default_properties
}

export interface Error {
    message: string;
    code: string;
    level: "info" | "warning" | "error"
}

export interface StarPrinterSpecs {
    SeriesName: string;
    dpi: number;
    maxWidth: number;
}

export interface SavedPrinterPreference {
    printer: Printer;
    layout: ReceiptTemplate;
}