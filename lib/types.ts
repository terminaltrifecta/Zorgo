// Menu Interfaces
export interface Location {
    locationId: number;
    name: string;
    forceClose?: boolean;
  }
  
  export interface Category {
    categoryId: number;
    name: string;
  }
  
  export interface BaseItem {
    baseItemId: number;
    categoryId: number;
    name: string;
    statusId?: number;
  }
  
  export interface MenuItem extends BaseItem {
    itemId: number;
    itemName?: string;
    price: number;
    defaultComponents: Component[];
    rules: Rule[];
  }
  
  // Component System
  export interface Component {
    componentId: number;
    servingsPerItem: number; // How many servings this provides to the item
    isBase: boolean; // Is this a default component?
    pricePerServing: number;
    componentType: number;
    servingWeight: number;
  }
  
  // Rule System - The heart of customization
  export interface Rule {
    ruleId: number;
    groupName: string; // "Choose your flavor", "Select Two Sides"
    minSelection: number;
    maxSelection: number;
    includedQuantity: number; // How many are free with base price
    items?: RuleItem[]; // For item-based rules (sides, add-ons)
    components?: RuleComponent[]; // For component-based rules (flavors, toppings)
  }
  
  export interface RuleItem {
    itemId: number;
    name: string;
    upchargePrice: number; // Additional cost beyond included quantity
  }
  
  export interface RuleComponent {
    componentId: number;
    name: string;
    upchargePrice: number;
  }
  
  // Order Interfaces
  export interface OrderItem {
    itemId: number;
    quantity: number;
    price: number; // Final calculated price
    components: OrderComponent[]; // All components (base + selected)
    selections: RuleSelection[]; // Track all rule-based selections
    attachedItems?: OrderItem[]; // For combos or linked items
    notes?: string;
  }
  
  export interface OrderComponent extends Component {
    ruleId?: number; // Which rule added this component
    upcharge?: number; // Any additional charge for this specific component
  }
  
  export interface RuleSelection {
    ruleId: number;
    selections: Selection[];
  }
  
  export interface Selection {
    type: "item" | "component";
    id: number; // itemId or componentId based on type
    quantity: number; // Handles multiple of same selection
    upcharge: number; // Track individual upcharges
  }
  
  export interface Customer {
    customerId?: number;
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
  }
  
  export interface Order {
    customer: Customer;
    locationId: number;
    methodId: number; // kiosk, pos, etc
    typeId: number; // delivery, pickup, dine-in
    items: OrderItem[];
    requestedTime?: number; // Unix timestamp
  }