// From your database schema
export interface Location {
  location_id: number;
  location_name: string;
  franchise_id: number;
  user_id?: string; // uuid in DB
  force_close: boolean;
  stripe_account_id?: string;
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
  is_published?: boolean; // Add missing field that the code expects
}

export interface EmployeeRole {
  role_id: number; // smallint in DB
  franchise_id: number; // Required, not optional
  role_name: string;
}

// New interfaces for enhanced scheduling
export interface EmployeeRoleAssignment {
  assignment_id: number;
  employee_id: number;
  role_id: number;
  is_primary: boolean;
  assigned_at: string;
  assigned_by?: number;
  notes?: string;
}

export interface ShiftTemplate {
  template_id: number;
  template_name: string;
  location_id: number;
  role_id: number;
  start_time: string; // time format (HH:MM:SS)
  end_time: string; // time format (HH:MM:SS)
  day_of_week?: number; // 0=Sunday, 1=Monday, etc.
  is_active: boolean;
  created_by?: number;
  created_at: string;
  notes?: string;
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

// Employee with roles (for availability view)
export interface EmployeeWithRoles extends Employee {
  roles: Array<{
    role_id: number;
    role_name: string;
    is_primary: boolean;
    assigned_at: string;
  }>;
}

// Shift assignment view (for detailed shift info)
export interface ShiftAssignmentView {
  shift_id: number;
  work_period_id: number;
  location_id: number;
  start_time: string;
  end_time: string;
  role_id: number;
  is_published: boolean;
  shift_notes?: string;
  role_name?: string;
  employee_shift_id?: number;
  employee_id?: number;
  first_name?: string;
  last_name?: string;
  display_name?: string;
  status_name?: string;
  is_absent?: boolean;
  is_payable?: boolean;
  assignment_notes?: string;
  assigned_at?: string;
}

// UI-specific state representations
export interface ShiftsUIState {
  selectedDate: string; // Currently focused date (YYYY-MM-DD)
  selectedLocationId: number | null;
  selectedWorkPeriodId: number | null;
  loading: boolean;
  error: string | null;
  viewMode: "timeline" | "calendar" | "list";
  showUnassignedOnly: boolean;
  showPublishedOnly: boolean;
  roleId?: number;
  statusId?: number;
  isAssigned?: boolean;
  isPublished?: boolean;
}

// Dashboard analytics & metrics derived from raw data
export interface LaborCostMetrics {
  totalHours: number;
  totalCost: number;
  averageHourlyRate: number;
}

export interface ShiftAnalytics {
  activeShiftCount: number;
  absentCount: number;
  unassignedCount: number;
  laborCost: LaborCostMetrics;
  roleDistribution: Record<string, number>;
  locationDistribution: Record<string, number>;
}

// Form types for creating/editing
export interface CreateShiftForm {
  workPeriodId: number;
  roleId: number;
  date: string;
  startTime: string;
  endTime: string;
  assignedEmployeeId?: number;
  notes?: string;
}

export interface CreateEmployeeForm {
  firstName: string;
  lastName: string;
  phone?: string;
  locationId?: number;
  payRate?: number;
  primaryRoleId?: number;
  employmentType?: string;
  notes?: string;
}

export interface CreateWorkPeriodForm {
  startDate: string;
  endDate: string;
  locationId?: number;
}

export interface AssignEmployeeForm {
  employeeId: number;
  shiftId: number;
  statusId?: number;
  isActive?: boolean;
  notes?: string;
}

export interface ShiftFilters {
  locationId?: number;
  workPeriodId?: number;
  roleId?: number;
  employeeId?: number;
  statusId?: number;
  dateRange?: {
    start: string;
    end: string;
  };
  isPublished?: boolean;
  isAssigned?: boolean;
}

export interface TimelineShift {
  id: number;
  title: string;
  startTime: number; // decimal hours (e.g., 10.5 for 10:30)
  endTime: number; // decimal hours
  duration: number;
  employees: Array<{ id: number; name: string; color: string }>;
  role: string;
  location: string;
  isAssigned: boolean;
  startTimeFormatted: string; // for display (e.g., "10:30")
  endTimeFormatted: string; // for display (e.g., "11:20")
  stackLevel?: number; // For smart positioning
  isCompact?: boolean; // For compact display logic
}

// ===== INVENTORY MANAGEMENT INTERFACES =====

// Core Inventory Entities
export interface Ingredient {
  id: number;
  name: string;
  franchise_id: number;
  zorgo_ingredient_id?: number;
  is_processed?: boolean;
}

export interface Component {
  id: number;
  name: string;
  franchise_id: number;
  component_type_id?: number;
  serving_weight?: number;
  in_container?: boolean;
  prep_ahead: boolean;
}

export interface ComponentType {
  id: number;
  type_name: string;
}

export interface InventoryUnit {
  unit_id: number;
  name: string;
}

// Stock Management
export interface LocationIngredientsStock {
  location_ingredient_id: number;
  location_id: number;
  ingredient_id: number;
  current_quantity: number;
  low_threshold: number;
  preferred_display_unit?: string;
}

export interface LocationComponentsStock {
  location_component_id: number;
  location_id: number;
  component_id: number;
  current_quantity_grams: number;
  low_threshold: number;
  preferred_display_unit?: string | null;
  grams_per_unit?: number | null;
}

// Unified inventory_transactions (B4 v2)
export type InventoryReferenceType = 'ingredient' | 'component' | 'misc';
export type InventoryTransactionType =
  | 'order_deduction'
  | 'supplier_delivery'
  | 'manual_restock'
  | 'manual_correction'
  | 'waste'
  | 'batch_prep';

export interface InventoryTransaction {
  id: number;
  location_id: number;
  franchise_id: number;
  reference_type: InventoryReferenceType;
  reference_id: number;
  reference_name: string;
  transaction_type: InventoryTransactionType;
  quantity_change: number;
  current_stock: number;
  display_unit?: string;
  order_id?: number;
  component_id?: number;
  component_name?: string;
  confidence_score?: number;
  notes?: string;
  created_at: string;
}

// Serving size transaction log (AI-initialized, POS-feedback-corrected)
// Every change is a row. Current value lives on component_ingredients.grams_per_serving.
export type ServingSizeSource = 'ai_init' | 'pos_feedback' | 'manual_override' | 'algorithmic';

export interface ServingSizeTransaction {
  id: number;
  component_id: number;
  ingredient_id: number;
  estimated_grams: number;
  confidence_score?: number;
  verified: boolean;
  source: ServingSizeSource;
  notes?: string;
  created_at: string;
}

// 336-vector weekly usage model
export interface UsageVector {
  id: number;
  location_id: number;
  reference_type: 'ingredient' | 'component';
  reference_id: number;
  vector: number[];
  sample_counts: number[];
  updated_at: string;
}

// Relationships
export interface ComponentIngredient {
  component_id: number;
  ingredient_id: number;
  grams_per_serving: number;
}

export interface ItemComponent {
  id: number;
  item_id: number;
  component_id: number;
  servings_per_item: number;
}

export interface Container {
  container_id: number;
}

export interface ComponentContainer {
  component_id: number;
  container_id: number;
  net_grams: number;
  servings_per_container: number;
  created_at: string;
  updated_at: string;
}

// Menu Items and Components
export interface Item {
  item_id: number; // Fixed: actual PK name
  base_item_id: number;
  name: string; // Fixed: required field
  price?: number; // Fixed: optional in DB
  status_id?: number; // Fixed: optional in DB
  created_at?: string; // Fixed: actual field in DB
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
  id: number; // Fixed: actual PK name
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
  type: "ingredient" | "component";
  entity_id: number;
  entity_name: string;
  current_quantity: number;
  low_threshold: number;
  location_id: number;
  location_name: string;
  severity: "low" | "critical";
}

// UI State for Inventory Management
export interface InventoryUIState {
  selectedLocationId: number | null;
  selectedTab:
    | "ingredients"
    | "components"
    | "items"
    | "suppliers"
    | "analytics";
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
    direction: "asc" | "desc";
  };
}
