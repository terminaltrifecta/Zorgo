// From your database schema
export interface Location {
  location_id: number;
  location_name: string;
  franchise_id: number;
  user_id: number;
  force_close: boolean;
}

export interface Employee {
  employee_id: number;
  first_name: string;
  last_name: string;
  phone_number?: number; // bigint in DB but number in JS
  location_id: number; // Required, not optional
  pin?: number; // smallint
  user_id?: string; // uuid
  display_name?: string;
  pay_rate?: number; // smallint in DB, but number in JS
  // Note: role_id does NOT exist in staging schema
}

export interface ShiftStatus {
  shift_status_id: number; // smallint in DB
  status_name: string;
  is_absent?: boolean;
  is_payable?: boolean;
}

export interface Shift {
  shift_id: number;
  work_period_id: number;
  location_id: number;
  start_time: string; // timestamp with time zone
  end_time: string; // timestamp with time zone
  role_id: number; // smallint in DB
  is_published: boolean;
  // Note: notes field does NOT exist in staging schema
}

export interface EmployeeShift {
  employee_shift_id: number;
  employee_id: number;
  shift_id?: number; // Can be null in DB
  shift_status_id?: number; // smallint, can be null
  is_active: boolean;
  notes?: string;
  created_at: string; // Required in DB
  updated_at: string; // Required in DB
}

// Composite type for use in the UI
export interface ShiftWithAssignment extends Shift {
  employee: Employee | null;
  status: ShiftStatus | null;
}

// New interfaces for Shifts Manager feature
export interface WorkPeriod {
  work_period_id: number;
  start_date: string; // timestamp with time zone (not just date!)
  end_date?: string; // timestamp with time zone, can be null
  location_id?: number; // smallint, can be null
}

export interface EmployeeRole {
  role_id: number; // smallint in DB
  franchise_id: number; // Required, not optional
  role_name: string;
}

// Enriched relationship types
export interface EmployeeShiftWithEmployee extends EmployeeShift {
  employee: Employee;
  shift_status: ShiftStatus | null;
}

export interface ShiftWithDetails extends Shift {
  work_period: WorkPeriod;
  role: EmployeeRole | null;
  assignments: EmployeeShiftWithEmployee[];
}

// UI-specific state representations
export interface ShiftsUIState {
  selectedDate: string; // Currently focused date (YYYY-MM-DD)
  selectedLocationId: number | null;
  loading: boolean;
  error: string | null;
}

// Dashboard analytics & metrics derived from raw data
export interface LaborCostMetrics {
  totalHours: number;
  totalCost: number;
}

export interface ShiftAnalytics {
  activeShiftCount: number;
  absentCount: number;
  laborCost: LaborCostMetrics;
}

// ===== INVENTORY MANAGEMENT INTERFACES =====

// Core Inventory Entities - Updated to match actual DB schema
export interface Ingredient {
  ingredient_id: number;
  name: string;
  zorgo_ingredient_id?: number;
  is_processed?: boolean;
}

export interface Component {
  component_id: number;
  name: string;
  franchise_id: number;
  component_type_id?: number;
  serving_weight?: number;
}

export interface ComponentType {
  component_type_id: number;
  component_type_name: string;
}

export interface Container {
  container_id: number;
  location_id: number;
  name: string;
  grams: number;
}

export interface InventoryUnit {
  unit_id: number;
  name: string;
}

// Stock Management - Updated to match actual DB schema
export interface LocationIngredientsStock {
  component_stock_id: number; // This is the actual PK name in DB
  location_id: number;
  ingredient_id: number;
  current_quantity: number;
  low_threshold: number;
}

export interface LocationComponentsStock {
  stock_id: number; // This is the actual PK name in DB
  location_id: number;
  component_id: number;
  current_quantity: number;
  low_threshold: number;
}

// Inventory Tracking
export interface Inventory {
  franchise_id: number;
  location_id: number;
  ingredient_id: number;
  unit_measurement_id?: number;
  time_measured: string; // timestamp with time zone
  quantity?: number;
}

// Transactions - Updated to match actual DB schema
export interface IngredientTransaction {
  inventory_transaction_id: number; // Actual PK name in DB
  ingredient_id: number;
  quantity_grams_change: number; // Actual field name in DB
  notes: string; // Required in DB
  created_at: string; // timestamp with time zone
}

export interface ComponentTransaction {
  component_transaction_id: number; // Actual PK name in DB
  component_id: number;
  quantity_changed: number;
  notes: string;
  created_at: string; // timestamp with time zone
}

// Relationships - Updated to match actual DB schema
export interface ComponentIngredient {
  component_id: number;
  ingredient_id: number;
  grams_per_item: number;
}

export interface ComponentContainer {
  component_id: number;
  container_id: number;
  net_grams: number;
  servings_per_container: number;
  created_at: string; // timestamp with time zone
  updated_at: string; // timestamp with time zone
}

export interface IngredientConstituent {
  processed_ingredient_id: number; // Actual PK name in DB
  constituent_ingredient_id: number;
  percentage_composition?: number;
}

// Menu Items and Components
export interface Item {
  item_id: number;
  franchise_id: number;
  name: string;
  price: number;
  status_id: number;
  category_id?: number;
  location_id?: number;
}

export interface ItemComponent {
  item_id: number;
  component_id: number;
  servings_per_item: number;
}

export interface ItemStatus {
  status_id: number;
  status: string;
}

export interface Category {
  category_id: number;
  name: string;
  franchise_id?: number;
}

// Suppliers and Orders 
export interface Supplier {
  supplier_id: number;
  supplier_name: string;
  location_id: number;
  email?: string;
  phone_number?: number;
  updated_at: string; // timestamp with time zone
}

export interface SupplierOrder {
  supplier_order_id: number;
  location_id: number;
  supplier_id: number;
  status_id: number;
}

export interface SupplierStatus {
  supplier_order_id: number;
  status: string;
}

// Zorgo Ingredients (reference data)
export interface ZorgoIngredient {
  zorgo_ingredient_id: number;
  name: string;
}

// Enriched Types for UI
export interface IngredientWithStock extends Ingredient {
  stock?: LocationIngredientsStock;
  unit?: InventoryUnit;
  transactions?: IngredientTransaction[];
  constituents?: IngredientConstituent[];
  constituent_ingredients?: Ingredient[];
}

export interface ComponentWithStock extends Component {
  stock?: LocationComponentsStock;
  component_type?: ComponentType;
  ingredients?: ComponentIngredient[];
  ingredient_details?: Ingredient[];
  containers?: ComponentContainer[];
  container_details?: Container[];
  transactions?: ComponentTransaction[];
}

export interface ItemWithComponents extends Item {
  components?: ItemComponent[];
  component_details?: Component[];
  status?: ItemStatus;
  category?: Category;
}

export interface SupplierWithOrders extends Supplier {
  orders?: SupplierOrder[];
  order_statuses?: SupplierStatus[];
}

export interface LocationWithInventory extends Location {
  ingredients_stock: LocationIngredientsStock[];
  components_stock: LocationComponentsStock[];
  containers: Container[];
}

// Inventory Analytics
export interface InventoryMetrics {
  totalIngredients: number;
  lowStockIngredients: number;
  totalComponents: number;
  lowStockComponents: number;
  totalValue: number;
  lastUpdated: string;
}

export interface StockAlert {
  id: string;
  type: 'ingredient' | 'component';
  entity_id: number;
  entity_name: string;
  current_quantity: number;
  low_threshold: number;
  location_id: number;
  location_name: string;
  severity: 'low' | 'critical';
}

// UI State for Inventory Management
export interface InventoryUIState {
  selectedLocationId: number | null;
  selectedTab: 'ingredients' | 'components' | 'items' | 'suppliers' | 'analytics';
  loading: boolean;
  error: string | null;
  filters: {
    search: string;
    category: number | null;
    lowStockOnly: boolean;
    supplier: number | null;
  };
  sortBy: {
    field: string;
    direction: 'asc' | 'desc';
  };
}

// Inventory Store State
export interface InventoryStoreState {
  // Entity collections keyed by their primary ID for O(1) look-ups
  ingredients: Record<number, IngredientWithStock>;
  components: Record<number, ComponentWithStock>;
  items: Record<number, ItemWithComponents>;
  suppliers: Record<number, SupplierWithOrders>;
  containers: Record<number, Container>;
  categories: Record<number, Category>;
  componentTypes: Record<number, ComponentType>;
  inventoryUnits: Record<number, InventoryUnit>;
  itemStatuses: Record<number, ItemStatus>;
  zorgoIngredients: Record<number, ZorgoIngredient>;
  
  // UI & derived data
  ui: InventoryUIState;
  analytics: InventoryMetrics | null;
  alerts: StockAlert[];
}
