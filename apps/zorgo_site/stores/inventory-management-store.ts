import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { supabaseStaging as supabase } from '@/lib/supabase';

// Updated interfaces to match finalized SQL schema
export interface LocationIngredient {
  location_ingredient_id: number // Updated primary key name
  location_id: number
  ingredient_id: number
  current_quantity: number // Now proper decimal/number type
  low_threshold: number
  notes?: string
  price_per_unit?: number
  zorgo_ingredient_id?: number
  name?: string
  is_processed?: boolean
  category?: string | null
}

export interface LocationComponent {
  location_component_id: number // Updated primary key name
  location_id: number
  component_id: number
  current_quantity: number // Now proper decimal/number type
  low_threshold: number
}

export interface ZorgoIngredient {
  id: number
  name: string
}

export interface Ingredient {
  id: number
  franchise_id: number
  zorgo_ingredient_id: number
  is_processed: boolean
}

export interface Component {
  id: number
  franchise_id: number
  name: string
  component_type_id: number
  serving_weight?: number
  price_per_serving?: number
}

export interface BaseItem {
  base_item_id: number // Updated primary key name
  franchise_id: number
  name: string
  created_at: string
  status_id?: number
  category_id?: number
}

export interface Item {
  item_id: number // Updated primary key name
  base_item_id: number // References base_items table
  name: string
  price?: number
  created_at: string
  status_id?: number
}

export interface Supplier {
  id: number
  location_id: number
  name: string
  email?: string | null
  phone_number?: string | null // Updated field name to match schema
  phone?: string | null // Alias for compatibility
  address?: string // Added address field
  created_at: string
  updated_at: string
}

export interface SupplierOrder {
  id: number
  location_id: number
  supplier_id: number
  status_id: number
  order_date?: string // Will be derived from created_at
  total_amount?: number // Calculated field
  created_at: string
  updated_at: string
}

export interface SupplierOrderItem {
  id: number
  order_id: number
  ingredient_id: number
  grams_per_package: number
  price_per_package: number // Price in cents
  quantity?: number
}

export interface InventoryTransaction {
  id: number
  location_ingredient_id: number // Updated to match new schema
  quantity_grams_change: number
  transaction_type_id: number
  notes?: string
  created_at: string
}

export interface ComponentTransaction {
  id: number
  location_component_id: number // Updated to match new schema
  quantity_servings_changed: number
  transaction_type_id: number
  notes?: string
  created_at: string
}

export interface Container {
  id: number
  location_id: number
  name: string
  grams: number // Updated field name to match schema
}

export interface Category {
  category_id: number
  franchise_id: number
  name: string
}

export interface ComponentType {
  id: number
  type_name: string
}

export interface Location {
  id: number
  name: string
  address?: string
  created_at: string
  updated_at: string
}

// Relationship interfaces
export interface ComponentIngredient {
  component_id: number
  ingredient_id: number
  grams_per_serving: number
}

export interface ComponentContainer {
  component_id: number
  container_id: number
  net_grams: number
  servings_per_container: number
  created_at: string
  updated_at: string
}

export interface ItemComponent {
  item_id: number
  component_id: number
  servings_per_item: number
}

// NEW: PostgreSQL Function Interfaces
export interface RuleOption {
  rule_option_id: number;
  rule_id: number;
  option_name: string;
  upcharge: number;
}

export interface ItemRule {
  rule_id: number;
  rule_name: string;
  options: RuleOption[];
}

export interface BundledItem {
  bundled_item_id: number;
  quantity: number;
}

export interface ItemVariant {
  name: string;
  price: number;
  status_id: number;
  components: ItemComponent[];
}

export interface ItemToCreate {
  name: string;
  franchise_id: number;
  category_id: number;
  status_id: number;
  rules: ItemRule[];
  bundled_items: BundledItem[];
  variants: ItemVariant[];
}

export interface ComponentData {
  franchise_id: number;
  name: string;
  component_type_id: number;
  serving_weight: number;
  price_per_serving: number;
}

export interface ComponentIngredientData {
  ingredient_id: number;
  grams_per_serving: number;
}

export interface Constituent {
  constituent_ingredient_id: number;
  percentage: number;
}

export interface IngredientUpdateData {
  franchise_id?: number;
  zorgo_ingredient_id?: number;
  is_processed?: boolean;
  constituents?: Constituent[];
}

export interface SupplierOrderItemData {
  ingredient_id: number;
  grams_per_package: number;
  price_per_package: number;
  quantity: number;
}

export interface OrderData {
  customer_id: number;
  location_id: number;
  order_type: number;
  order_method: number;
  time_placed: string;
  time_requested: string;
}

export interface OrderItemDetail {
  component_id: number;
  quantity_servings: number;
  is_base_component: boolean;
  upcharge_at_order: number;
}

export interface OrderedItem {
  item_id: number;
  quantity: number;
  price_at_order: number;
  details: OrderItemDetail[];
}

// RPC Call Parameter Interfaces
export interface CreateItemsParams {
  p_items_data: ItemToCreate[];
}

export interface UpdateItemParams {
  p_base_item_id: number;
  p_item_data: ItemToCreate;
}

export interface DeleteItemParams {
  p_base_item_id: number;
}

export interface CreateComponentParams {
  p_component_data: ComponentData;
  p_ingredients_data: ComponentIngredientData[];
}

export interface UpdateComponentParams {
  p_component_id: number;
  p_component_data: Partial<ComponentData>;
  p_ingredients_data: ComponentIngredientData[];
}

export interface DeleteComponentParams {
  p_component_id: number;
}

export interface CreateIngredientParams {
  p_franchise_id: number;
  p_zorgo_ingredient_id: number;
  p_is_processed: boolean;
  p_constituents_data?: Constituent[];
}

export interface UpdateIngredientParams {
  p_ingredient_id: number;
  p_ingredient_data: IngredientUpdateData;
}

export interface DeleteIngredientParams {
  p_ingredient_id: number;
}

export interface ComponentTransactionParams {
  p_location_id: number;
  p_component_id: number;
  p_servings_to_prepare: number;
}

export interface InventoryTransactionParams {
  p_location_id: number;
  p_item_id: number;
  p_item_type: 'ingredient' | 'component';
  p_quantity_change: number;
  p_transaction_type_id: number;
  p_notes?: string;
}

export interface CreateSupplierOrderParams {
  p_location_id: number;
  p_supplier_id: number;
  p_status_id: number;
  p_order_items_data: SupplierOrderItemData[];
}

export interface ReceiveSupplierOrderParams {
  p_supplier_order_id: number;
  p_location_id: number;
}

export interface CreateCustomerOrderParams {
  p_order_data: OrderData;
  p_ordered_items_data: OrderedItem[];
}

export interface AssignComponentToContainerParams {
  p_component_id: number;
  p_container_id: number;
  p_net_grams: number;
  p_servings_per_container: number;
}

// Store state interface
export interface InventoryManagementState {
  // Core data
  zorgoIngredients: Record<number, ZorgoIngredient>;
  ingredients: Record<number, Ingredient>;
  components: Record<number, Component>;
  componentTypes: Record<number, ComponentType>;
  baseItems: Record<number, BaseItem>;
  items: Record<number, Item>;
  categories: Record<number, Category>;
  suppliers: Record<number, Supplier>;
  containers: Record<number, Container>;
  locations: Record<number, Location>;

  // Location-specific data
  locationIngredients: Record<number, LocationIngredient>;
  locationComponents: Record<number, LocationComponent>;

  // Relationships
  componentIngredients: ComponentIngredient[];
  componentContainers: ComponentContainer[];
  itemComponents: ItemComponent[];

  // Transactions
  inventoryTransactions: InventoryTransaction[];
  componentTransactions: ComponentTransaction[];
  supplierOrders: SupplierOrder[];
  supplierOrderItems: SupplierOrderItem[];

  // Menu management (from SQL schema)
  itemRules: Record<number, any>;
  itemRuleOptions: Record<number, any>;

  // UI state
  selectedLocationId: number | null;
  loading: boolean;
  error: string | null;
  
  // RPC state
  isCallingRpc: boolean;
  rpcError: string | null;

  // New: aggregated combined transactions for UI
  combinedTransactions: Array<{
    id: number;
    ingredient_name: string;
    type: string;
    quantity: number;
    date: string;
    user?: string;
  }>;

  // Separate arrays for ingredient and component transactions
  uiIngredientTransactions: Array<{
    id: number;
    ingredient_name: string;
    type: string;
    quantity: number;
    date: string;
    user?: string;
  }>;

  uiComponentTransactions: Array<{
    id: number;
    component_name: string;
    type: string;
    quantity: number;
    date: string;
    user?: string;
  }>;
}

// Store actions interface
export interface InventoryManagementActions {
  // Initialization
  init: (franchiseId: number, locationId?: number) => Promise<void>;
  setSelectedLocation: (locationId: number | null) => void;
  clearError: () => void;
  
  // Fetch functions (missing from original)
  fetchLocationIngredients: (locationId: number) => Promise<void>;
  fetchLocationComponents: (locationId: number) => Promise<void>;
  fetchSuppliers: () => Promise<void>;
  fetchSupplierOrders: (locationId: number) => Promise<void>;
  fetchSupplierOrderItems: (orderId: number) => Promise<void>;
  fetchBaseItems: () => Promise<void>;
  fetchItems: () => Promise<void>;
  fetchCategories: () => Promise<void>;
  fetchItemRules: () => Promise<void>;
  fetchItemRuleOptions: () => Promise<void>;
  fetchZorgoIngredients: () => Promise<void>;
  fetchIngredients: () => Promise<void>;
  fetchIngredientConstituents: () => Promise<void>;
  fetchInventoryTransactions: (locationId: number) => Promise<void>;
  
  // Zorgo Ingredients (read-only from central catalog)
  getZorgoIngredients: () => ZorgoIngredient[];
  
  // Ingredients CRUD
  createIngredient: (franchiseId: number, zorgoIngredientId: number, isProcessed: boolean) => Promise<Ingredient>;
  updateIngredient: (id: number, updates: Partial<Ingredient>) => Promise<void>;
  deleteIngredient: (id: number) => Promise<void>;
  getIngredientsByLocation: (locationId: number) => LocationIngredient[];
  
  // Components CRUD
  createComponent: (payload: {
    franchise_id: number;
    name: string;
    component_type_id: number;
    serving_weight?: number;
    price_per_serving?: number;
  }) => Promise<Component>;
  updateComponent: (id: number, updates: Partial<Component>) => Promise<void>;
  deleteComponent: (id: number) => Promise<void>;
  getComponentsByLocation: (locationId: number) => LocationComponent[];
  
  // Base Items CRUD
  createBaseItem: (payload: {
    franchise_id: number;
    name: string;
    category_id?: number;
    status_id?: number;
  }) => Promise<BaseItem>;
  updateBaseItem: (itemId: number, updates: Partial<BaseItem>) => Promise<void>;
  deleteBaseItem: (itemId: number) => Promise<void>;
  
  // Item Variants CRUD
  createItem: (locationId: number, payload: Partial<Item>) => Promise<Item>;
  updateItem: (itemId: number, payload: Partial<Item>) => Promise<void>;
  deleteItem: (itemId: number) => Promise<void>;
  removeItem: (itemId: number) => void;
  
  // Categories CRUD
  createCategory: (franchiseId: number, name: string) => Promise<Category>;
  updateCategory: (categoryId: number, name: string) => Promise<void>;
  deleteCategory: (categoryId: number) => Promise<void>;
  
  // Suppliers CRUD
  createSupplier: (payload: {
    location_id: number;
    name: string;
    email?: string;
    phone_number?: string;
    phone?: string;
    address?: string;
  }) => Promise<Supplier>;
  updateSupplier: (id: number, updates: Partial<Supplier>) => Promise<void>;
  deleteSupplier: (id: number) => Promise<void>;
  getSuppliersByLocation: (locationId: number) => Supplier[];
  
  // Containers CRUD
  createContainer: (payload: {
    location_id: number;
    name: string;
    grams: number;
  }) => Promise<Container>;
  updateContainer: (id: number, updates: Partial<Container>) => Promise<void>;
  deleteContainer: (id: number) => Promise<void>;
  getContainersByLocation: (locationId: number) => Container[];
  
  // Stock management
  updateIngredientStock: (locationId: number, ingredientId: number, currentQuantity: number, lowThreshold: number) => Promise<void>;
  updateComponentStock: (locationId: number, componentId: number, currentQuantity: number, lowThreshold: number) => Promise<void>;
  
  // Relationship management
  addComponentIngredient: (componentId: number, ingredientId: number, gramsPerServing: number) => Promise<void>;
  removeComponentIngredient: (componentId: number, ingredientId: number) => Promise<void>;
  addComponentContainer: (componentId: number, containerId: number, netGrams: number, servingsPerContainer: number) => Promise<void>;
  removeComponentContainer: (componentId: number, containerId: number) => Promise<void>;
  addItemComponent: (itemId: number, componentId: number, servingsPerItem: number) => Promise<void>;
  removeItemComponent: (itemId: number, componentId: number) => Promise<void>;
  
  // Supplier Orders
  createSupplierOrder: (locationId: number, supplierId: number, statusId: number) => Promise<SupplierOrder>;
  updateSupplierOrder: (orderId: number, updates: Partial<SupplierOrder>) => Promise<void>;
  deleteSupplierOrder: (orderId: number) => Promise<void>;
  updateSupplierOrderStatus: (orderId: number, statusId: number) => Promise<void>;
  addSupplierOrderItem: (orderId: number, ingredientId: number, gramsPerPackage: number, pricePerPackage: number, quantity?: number) => Promise<void>;
  updateSupplierOrderItem: (orderItemId: number, updates: Partial<SupplierOrderItem>) => Promise<void>;
  removeSupplierOrderItem: (orderItemId: number) => Promise<void>;
  
  // Transactions with automatic stock updates
  addInventoryTransaction: (ingredientId: number, quantityGramsChange: number, transactionTypeId: number, notes?: string) => Promise<void>;
  addComponentTransaction: (componentId: number, quantityServingsChanged: number, transactionTypeId: number, notes?: string) => Promise<void>;
  
  // Stock receipt from supplier orders (automatically updates stock)
  receiveSupplierOrder: (orderId: number, receivedItems: Array<{
    orderItemId: number;
    receivedQuantity: number;
  }>) => Promise<void>;
  
  // Prep components (reduces ingredient stock, increases component stock)
  prepComponent: (componentId: number, servings: number, locationId: number) => Promise<void>;
  
  // Consume ingredients for direct use (reduces stock)
  consumeIngredients: (locationId: number, ingredients: Array<{
    ingredientId: number;
    gramsUsed: number;
    reason: string;
  }>) => Promise<void>;
  
  // Analytics and derived data
  getInventoryAnalytics: (locationId: number) => {
    totalValue: number;
    lowStockCount: number;
    outOfStockCount: number;
    totalItems: number;
  };
  getCostBreakdown: (locationId: number) => Array<{
    ingredient: string;
    cost: number;
    percentage: number;
  }>;
  getSupplierPerformance: (locationId: number) => Array<{
    supplierId: number;
    name: string;
    totalSpent: number;
    orderCount: number;
    lastOrderDate: string;
  }>;
  
  // NEW: PostgreSQL RPC Functions
  // Item & Component Management
  createItems: (itemsData: ItemToCreate[]) => Promise<number[] | null>;
  updateItemRpc: (baseItemId: number, itemData: ItemToCreate) => Promise<void>;
  deleteItemRpc: (baseItemId: number) => Promise<string | null>;
  
  // Component Management
  createComponentRpc: (componentData: ComponentData, ingredientsData: ComponentIngredientData[]) => Promise<number | null>;
  updateComponentRpc: (componentId: number, componentData: Partial<ComponentData>, ingredientsData: ComponentIngredientData[]) => Promise<void>;
  deleteComponentRpc: (componentId: number) => Promise<string | null>;
  
  // Ingredient & Composition Management
  createIngredientRpc: (franchiseId: number, zorgoId: number, isProcessed: boolean, constituents?: Constituent[]) => Promise<number | null>;
  updateIngredientRpc: (ingredientId: number, ingredientData: IngredientUpdateData) => Promise<void>;
  deleteIngredientRpc: (ingredientId: number) => Promise<string | null>;
  
  // Inventory & Transaction Management
  prepareComponent: (locationId: number, componentId: number, servingsToPrepare: number) => Promise<void>;
  adjustInventory: (params: InventoryTransactionParams) => Promise<number | null>;
  
  // Order Management
  createSupplierOrderRpc: (locationId: number, supplierId: number, statusId: number, orderItems: SupplierOrderItemData[]) => Promise<number | null>;
  receiveSupplierOrderRpc: (supplierOrderId: number, locationId: number) => Promise<void>;
  createCustomerOrder: (orderData: OrderData, orderedItems: OrderedItem[]) => Promise<number | null>;
  
  // Linking & Container Management
  assignComponentToContainer: (componentId: number, containerId: number, netGrams: number, servingsPerContainer: number) => Promise<void>;

  // COMPREHENSIVE CRUD OPERATIONS FOR INVENTORY MANAGEMENT

  // === INGREDIENT MANAGEMENT ===
  
  // Create new ingredient (links to zorgo_ingredients)
  createIngredientFromZorgo: (franchiseId: number, zorgoIngredientId: number, isProcessed?: boolean) => Promise<Ingredient>;

  // Initialize ingredient stock for a location
  initializeIngredientStock: (locationId: number, ingredientId: number, initialQuantity?: number, lowThreshold?: number) => Promise<LocationIngredient>;

  // === COMPONENT MANAGEMENT ===
  
  // Create new component
  createComponentComplete: (payload: {
    franchise_id: number;
    name: string;
    component_type_id: number;
    serving_weight: number;
    in_container: boolean;
    ingredients: Array<{
      ingredient_id: number;
      grams_per_serving: number;
    }>;
  }) => Promise<Component>;

  // Initialize component stock for a location
  initializeComponentStock: (locationId: number, componentId: number, initialQuantity?: number, lowThreshold?: number) => Promise<LocationComponent>;

  // === SUPPLIER MANAGEMENT ===
  
  // Create supplier with full validation
  createSupplierComplete: (payload: {
    location_id: number;
    name: string;
    email?: string;
    phone_number?: string;
    location: string;
    categories: string[];
  }) => Promise<Supplier>;

  // === TRANSACTION MANAGEMENT ===
  
  // Receive stock from supplier (updates inventory and creates transaction)
  receiveStockComplete: (payload: {
    locationId: number;
    ingredientId: number;
    quantityGrams: number;
    cost: number;
    supplier?: string;
    notes?: string;
  }) => Promise<InventoryTransaction>;

  // Log waste (reduces inventory and creates transaction)
  logWasteComplete: (payload: {
    locationId: number;
    ingredientId: number;
    quantityGrams: number;
    reason: string;
    notes?: string;
  }) => Promise<InventoryTransaction>;

  // Prep component (reduces ingredient stock, increases component stock)
  prepComponentComplete: (payload: {
    locationId: number;
    componentId: number;
    servings: number;
    notes?: string;
  }) => Promise<ComponentTransaction>;

  // === HELPER FUNCTIONS ===
  
  // Get location ingredient ID
  getLocationIngredientId: (locationId: number, ingredientId: number) => Promise<number>;

  // Get location component ID
  getLocationComponentId: (locationId: number, componentId: number) => Promise<number>;

  // === FETCH FUNCTIONS ===
  
  // Fetch component ingredients
  fetchComponentIngredients: () => Promise<void>;

  // === SUPPLIER ORDER MANAGEMENT ===
  
  // Create supplier order with items
  createSupplierOrderComplete: (payload: {
    locationId: number;
    supplierId: number;
    items: Array<{
      ingredientId: number;
      gramsPerPackage: number;
      pricePerPackage: number;
      quantity: number;
    }>;
  }) => Promise<SupplierOrder>;

  // === CONTAINER MANAGEMENT ===
  
  // Create container with proper validation
  createContainerComplete: (payload: {
    location_id: number;
    name: string;
    weight_grams: number;
    container_type_id: number;
    notes?: string;
  }) => Promise<Container>;
}

// Helper to convert array to record
const toRecord = <T extends { [key: string]: any }>(
  array: T[],
  key: keyof T
): Record<string | number, T> => {
  return array.reduce((acc, item) => {
    acc[item[key]] = item;
    return acc;
  }, {} as Record<string | number, T>);
};

export const useInventoryManagementStore = create<InventoryManagementState & InventoryManagementActions>()(
  devtools(
    (set, get) => ({
      // Initial state
      zorgoIngredients: {},
      ingredients: {},
      components: {},
      componentTypes: {},
      baseItems: {},
      items: {},
      categories: {},
      suppliers: {},
      containers: {},
      locations: {},
      locationIngredients: {},
      locationComponents: {},
      componentIngredients: [],
      componentContainers: [],
      itemComponents: [],
      inventoryTransactions: [],
      componentTransactions: [],
      supplierOrders: [],
      supplierOrderItems: [],
      itemRules: {},
      itemRuleOptions: {},
      selectedLocationId: null,
      loading: false,
      error: null,
      isCallingRpc: false,
      rpcError: null,
      combinedTransactions: [],
      
      // Separate arrays for ingredient and component transactions
      uiIngredientTransactions: [],
      uiComponentTransactions: [],

      // Initialization
      init: async (franchiseId: number, locationId?: number) => {
        set({ loading: true, error: null });
        
        try {
          // Fetch all core data
          const [
            zorgoIngredientsRes,
            ingredientsRes,
            componentsRes,
            componentTypesRes,
            baseItemsRes,
            itemsRes,
            categoriesRes,
            suppliersRes,
            containersRes,
            locationsRes,
            locationIngredientsRes,
            locationComponentsRes,
            componentIngredientsRes,
            componentContainersRes,
            itemComponentsRes,
            supplierOrdersRes,
          ] = await Promise.all([
            supabase.from('zorgo_ingredients').select('*'),
            supabase.from('ingredients').select('*, zorgo_ingredient:zorgo_ingredients(*)').eq('franchise_id', franchiseId),
            supabase.from('components').select('*, component_type:component_types(*)').eq('franchise_id', franchiseId),
            supabase.from('component_types').select('*'),
            supabase.from('base_items').select('*, category:categories(*)').eq('franchise_id', franchiseId),
            supabase.from('items').select('*, base_item:base_items(*)'),
            supabase.from('categories').select('*').eq('franchise_id', franchiseId),
            supabase.from('suppliers').select('*'),
            supabase.from('containers').select('*'),
            supabase.from('locations').select('*'),
            supabase.from('location_ingredients').select('*')
            .eq('location_id', locationId),
            supabase.from('location_components').select('*, component:components(*, component_type:component_types(*))'),
            supabase.from('component_ingredients').select('*, ingredient:ingredients(*), component:components(*)'),
            supabase.from('component_containers').select('*, component:components(*), container:containers(*)'),
            supabase.from('item_components').select('*, component:components(*)'),
            supabase.from('supplier_orders').select('*, supplier:suppliers(*)'),
          ]);

          // Handle any errors
          const errors = [
            zorgoIngredientsRes.error,
            ingredientsRes.error,
            componentsRes.error,
            componentTypesRes.error,
            baseItemsRes.error,
            itemsRes.error,
            categoriesRes.error,
            suppliersRes.error,
            containersRes.error,
            locationsRes.error,
            locationIngredientsRes.error,
            locationComponentsRes.error,
            componentIngredientsRes.error,
            componentContainersRes.error,
            itemComponentsRes.error,
            supplierOrdersRes.error,
          ].filter(Boolean);

          if (errors.length > 0) {
            throw new Error(`Database errors: ${errors.map(e => e?.message).join(', ')}`);
          }

          // Filter by location if specified
          const filterByLocation = (data: any[], locationField: string) => 
            locationId ? data.filter(item => item[locationField] === locationId) : data;

          set({
            zorgoIngredients: toRecord(zorgoIngredientsRes.data || [], 'id'),
            ingredients: toRecord(ingredientsRes.data || [], 'id'),
            components: toRecord(componentsRes.data || [], 'id'),
            componentTypes: toRecord(componentTypesRes.data || [], 'id'),
            baseItems: toRecord(baseItemsRes.data || [], 'base_item_id'),
            items: toRecord(itemsRes.data || [], 'item_id'),
            categories: toRecord(categoriesRes.data || [], 'category_id'),
            suppliers: toRecord(filterByLocation(suppliersRes.data || [], 'location_id'), 'id'),
            containers: toRecord(filterByLocation(containersRes.data || [], 'location_id'), 'id'),
            locations: toRecord(locationsRes.data || [], 'id'),
            locationIngredients: toRecord(filterByLocation(locationIngredientsRes.data || [], 'location_id'), 'location_ingredient_id'),
            locationComponents: toRecord(filterByLocation(locationComponentsRes.data || [], 'location_id'), 'location_component_id'),
            componentIngredients: componentIngredientsRes.data || [],
            componentContainers: componentContainersRes.data || [],
            itemComponents: itemComponentsRes.data || [],
            supplierOrders: supplierOrdersRes.data || [],
            selectedLocationId: locationId || null,
            loading: false,
          });
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to initialize inventory data',
            loading: false 
          });
        }
      },

      setSelectedLocation: (locationId: number | null) => {
        set({ selectedLocationId: locationId });
      },

      clearError: () => {
        set({ error: null });
      },

      // Zorgo Ingredients (read-only)
      getZorgoIngredients: () => {
        return Object.values(get().zorgoIngredients);
      },

      // Ingredients CRUD
      createIngredient: async (franchiseId: number, zorgoIngredientId: number, isProcessed: boolean) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('ingredients')
            .insert({
              franchise_id: franchiseId,
              zorgo_ingredient_id: zorgoIngredientId,
              is_processed: isProcessed,
            })
            .select('*, zorgo_ingredient:zorgo_ingredients(*)')
            .single();

          if (error) throw error;

          set(state => ({
            ingredients: { ...state.ingredients, [data.id]: data },
            loading: false,
          }));

          return data;
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to create ingredient',
            loading: false 
          });
          throw error;
        }
      },

      updateIngredient: async (id: number, updates: Partial<Ingredient>) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('ingredients')
            .update(updates)
            .eq('id', id)
            .select('*, zorgo_ingredient:zorgo_ingredients(*)')
            .single();

          if (error) throw error;

          set(state => ({
            ingredients: { ...state.ingredients, [id]: data },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to update ingredient',
            loading: false 
          });
        }
      },

      deleteIngredient: async (id: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('ingredients')
            .delete()
            .eq('id', id);

          if (error) throw error;

          set(state => {
            const { [id]: deleted, ...rest } = state.ingredients;
            return { ingredients: rest, loading: false };
          });
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to delete ingredient',
            loading: false 
          });
        }
      },

      getIngredientsByLocation: (locationId: number) => {
        return Object.values(get().locationIngredients).filter(li => li.location_id === locationId);
      },

      // Components CRUD
      createComponent: async (payload) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('components')
            .insert(payload)
            .select('*, component_type:component_types(*)')
            .single();

          if (error) throw error;

          set(state => ({
            components: { ...state.components, [data.id]: data },
            loading: false,
          }));

          return data;
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to create component',
            loading: false 
          });
          throw error;
        }
      },

      updateComponent: async (id: number, updates: Partial<Component>) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('components')
            .update(updates)
            .eq('id', id)
            .select('*, component_type:component_types(*)')
            .single();

          if (error) throw error;

          set(state => ({
            components: { ...state.components, [id]: data },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to update component',
            loading: false 
          });
        }
      },

      deleteComponent: async (id: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('components')
            .delete()
            .eq('id', id);

          if (error) throw error;

          set(state => {
            const { [id]: deleted, ...rest } = state.components;
            return { components: rest, loading: false };
          });
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to delete component',
            loading: false 
          });
        }
      },

      getComponentsByLocation: (locationId: number) => {
        return Object.values(get().locationComponents).filter(lc => lc.location_id === locationId);
      },

      // Base Items CRUD
      createBaseItem: async (payload) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('base_items')
            .insert(payload)
            .select('*, category:categories(*)')
            .single();

          if (error) throw error;

          set(state => ({
            baseItems: { ...state.baseItems, [data.base_item_id]: data },
            loading: false,
          }));

          return data;
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to create base item',
            loading: false 
          });
          throw error;
        }
      },

      updateBaseItem: async (itemId: number, updates: Partial<BaseItem>) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('base_items')
            .update(updates)
            .eq('base_item_id', itemId)
            .select('*, category:categories(*)')
            .single();

          if (error) throw error;

          set(state => ({
            baseItems: { ...state.baseItems, [itemId]: data },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to update base item',
            loading: false 
          });
        }
      },

      deleteBaseItem: async (itemId: number) => {
        set({ loading: true });
        try {
          // First, delete all items that reference this base_item
          // This is necessary because base_item_id is NOT NULL but constraint is ON DELETE SET NULL
          const { error: itemsError } = await supabase
            .schema('staging')
            .from('items')
            .delete()
            .eq('base_item_id', itemId);

          if (itemsError) throw itemsError;

          // Now delete the base_item itself
          const { error: baseItemError } = await supabase
            .schema('staging')
            .from('base_items')
            .delete()
            .eq('base_item_id', itemId);

          if (baseItemError) throw baseItemError;

          set(state => {
            // Remove base item from state
            const { [itemId]: deletedBaseItem, ...restBaseItems } = state.baseItems;
            
            // Remove associated items from state  
            const filteredItems = Object.fromEntries(
              Object.entries(state.items).filter(([_, item]) => item.base_item_id !== itemId)
            );
            
            return { 
              baseItems: restBaseItems, 
              items: filteredItems,
              loading: false 
            };
          });
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to delete base item',
            loading: false 
          });
          throw error; // Re-throw to allow component error handling
        }
      },

      // Item Variants CRUD
      createItem: async (locationId: number, payload: Partial<Item>) => {
        try {
          const { data, error } = await supabase
            .from('items')
            .insert({
              base_item_id: payload.base_item_id!,
              name: payload.name!,
              price: payload.price,
              status_id: payload.status_id,
            })
            .select('*, base_item:base_items(*)')
            .single();

          if (error) throw error;

          set(state => ({
            items: { ...state.items, [data.item_id]: data },
            loading: false,
          }));

          return data;
        } catch (error: any) {
          set({ error: error.message, loading: false });
          throw error;
        }
      },

      updateItem: async (itemId: number, payload: Partial<Item>) => {
        try {
          set({ loading: true, error: null });

          const updates = {
            name: payload.name,
            price: payload.price,
            status_id: payload.status_id,
          };

          const { data, error } = await supabase
            .from('items')
            .update(updates)
            .eq('item_id', itemId)
            .select('*, base_item:base_items(*)')
            .single();

          if (error) throw error;

          set(state => ({
            items: { ...state.items, [data.item_id]: data },
            loading: false,
          }));

          return data;
        } catch (error: any) {
          set({ error: error.message, loading: false });
          throw error;
        }
      },

      deleteItem: async (itemId: number) => {
        try {
          set({ loading: true, error: null });

          const { error } = await supabase
            .from('items')
            .delete()
            .eq('item_id', itemId);

          if (error) throw error;

          set(state => {
            const newItems = { ...state.items };
            delete newItems[itemId];
            return { items: newItems, loading: false };
          });
        } catch (error: any) {
          set({ error: error.message, loading: false });
          throw error;
        }
      },

      // Optimistic removal for immediate UI updates
      removeItem: (itemId: number) => {
        set(state => {
          const newItems = { ...state.items };
          delete newItems[itemId];
          return { items: newItems };
        });
      },

      // Categories CRUD
      createCategory: async (franchiseId: number, name: string) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('categories')
            .insert({ franchise_id: franchiseId, name })
            .select()
            .single();

          if (error) throw error;

          set(state => ({
            categories: { ...state.categories, [data.category_id]: data },
            loading: false,
          }));

          return data;
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to create category',
            loading: false 
          });
          throw error;
        }
      },

      updateCategory: async (categoryId: number, name: string) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('categories')
            .update({ name })
            .eq('category_id', categoryId)
            .select()
            .single();

          if (error) throw error;

          set(state => ({
            categories: { ...state.categories, [categoryId]: data },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to update category',
            loading: false 
          });
        }
      },

      deleteCategory: async (categoryId: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('categories')
            .delete()
            .eq('category_id', categoryId);

          if (error) throw error;

          set(state => {
            const { [categoryId]: deleted, ...rest } = state.categories;
            return { categories: rest, loading: false };
          });
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to delete category',
            loading: false 
          });
        }
      },

      // Suppliers CRUD
      createSupplier: async (payload) => {
        set({ loading: true });
        try {
          // Transform phone alias to phone_number for database
          const dbPayload = {
            location_id: payload.location_id,
            name: payload.name,
            email: payload.email,
            phone_number: payload.phone_number,
            address: payload.address,
          };

          const { data, error } = await supabase
            .from('suppliers')
            .insert(dbPayload)
            .select()
            .single();

          if (error) throw error;

          // Add phone alias for compatibility
          const supplierWithAlias = {
            ...data,
            phone: data.phone_number,
          };

          set(state => ({
            suppliers: { ...state.suppliers, [data.id]: supplierWithAlias },
            loading: false,
          }));

          return supplierWithAlias;
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to create supplier',
            loading: false 
          });
          throw error;
        }
      },

      updateSupplier: async (id: number, updates: Partial<Supplier>) => {
        set({ loading: true });
        try {
          // Transform phone alias to phone_number for database
          const dbUpdates = { ...updates };
          if ('phone' in updates && !updates.phone_number) {
            dbUpdates.phone_number = updates.phone;
            delete dbUpdates.phone;
          }

          const { data, error } = await supabase
            .from('suppliers')
            .update(dbUpdates)
            .eq('id', id)
            .select()
            .single();

          if (error) throw error;

          // Add phone alias for compatibility
          const supplierWithAlias = {
            ...data,
            phone: data.phone_number,
          };

          set(state => ({
            suppliers: { ...state.suppliers, [id]: supplierWithAlias },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to update supplier',
            loading: false 
          });
        }
      },

      deleteSupplier: async (id: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('suppliers')
            .delete()
            .eq('id', id);

          if (error) throw error;

          set(state => {
            const { [id]: deleted, ...rest } = state.suppliers;
            return { suppliers: rest, loading: false };
          });
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to delete supplier',
            loading: false 
          });
        }
      },

      getSuppliersByLocation: (locationId: number) => {
        return Object.values(get().suppliers).filter(s => s.location_id === locationId);
      },

      // Containers CRUD
      createContainer: async (payload) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('containers')
            .insert(payload)
            .select()
            .single();

          if (error) throw error;

          set(state => ({
            containers: { ...state.containers, [data.id]: data },
            loading: false,
          }));

          return data;
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to create container',
            loading: false 
          });
          throw error;
        }
      },

      updateContainer: async (id: number, updates: Partial<Container>) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('containers')
            .update(updates)
            .eq('id', id)
            .select()
            .single();

          if (error) throw error;

          set(state => ({
            containers: { ...state.containers, [id]: data },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to update container',
            loading: false 
          });
        }
      },

      deleteContainer: async (id: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('containers')
            .delete()
            .eq('id', id);

          if (error) throw error;

          set(state => {
            const { [id]: deleted, ...rest } = state.containers;
            return { containers: rest, loading: false };
          });
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to delete container',
            loading: false 
          });
        }
      },

      getContainersByLocation: (locationId: number) => {
        return Object.values(get().containers).filter(c => c.location_id === locationId);
      },

      // Stock management
      updateIngredientStock: async (locationId: number, ingredientId: number, currentQuantity: number, lowThreshold: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('location_ingredients')
            .upsert({
              location_id: locationId,
              ingredient_id: ingredientId,
              current_quantity: currentQuantity,
              low_threshold: lowThreshold,
            });

          if (error) throw error;

          // Refresh from server to sync state without deep joins
          await get().fetchLocationIngredients(locationId);

          set({ loading: false });
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to update ingredient stock',
            loading: false 
          });
        }
      },

      updateComponentStock: async (locationId: number, componentId: number, currentQuantity: number, lowThreshold: number) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            
            .from('location_components')
            .upsert({
              location_id: locationId,
              component_id: componentId,
              current_quantity: currentQuantity,
              low_threshold: lowThreshold,
            })
            .select('*, component:components(*, component_type:component_types(*))')
            .single();

          if (error) throw error;

          set(state => ({
            locationComponents: { ...state.locationComponents, [data.location_component_id]: data },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to update component stock',
            loading: false 
          });
        }
      },

      // Relationship management
      addComponentIngredient: async (componentId: number, ingredientId: number, gramsPerServing: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('component_ingredients')
            .insert({
              component_id: componentId,
              ingredient_id: ingredientId,
              grams_per_serving: gramsPerServing,
            });

          if (error) throw error;

          // Refetch component ingredients
          const { data } = await supabase
            .from('component_ingredients')
            .select('*, ingredient:ingredients(*), component:components(*)');

          set(state => ({
            componentIngredients: data || [],
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to add component ingredient',
            loading: false 
          });
        }
      },

      removeComponentIngredient: async (componentId: number, ingredientId: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('component_ingredients')
            .delete()
            .eq('component_id', componentId)
            .eq('ingredient_id', ingredientId);

          if (error) throw error;

          set(state => ({
            componentIngredients: state.componentIngredients.filter(
              ci => !(ci.component_id === componentId && ci.ingredient_id === ingredientId)
            ),
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to remove component ingredient',
            loading: false 
          });
        }
      },

      addComponentContainer: async (componentId: number, containerId: number, netGrams: number, servingsPerContainer: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('component_containers')
            .insert({
              component_id: componentId,
              container_id: containerId,
              net_grams: netGrams,
              servings_per_container: servingsPerContainer,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            });

          if (error) throw error;

          // Refetch component containers
          const { data } = await supabase
            .from('component_containers')
            .select('*, component:components(*), container:containers(*)');

          set(state => ({
            componentContainers: data || [],
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to add component container',
            loading: false 
          });
        }
      },

      removeComponentContainer: async (componentId: number, containerId: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('component_containers')
            .delete()
            .eq('component_id', componentId)
            .eq('container_id', containerId);

          if (error) throw error;

          set(state => ({
            componentContainers: state.componentContainers.filter(
              cc => !(cc.component_id === componentId && cc.container_id === containerId)
            ),
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to remove component container',
            loading: false 
          });
        }
      },

      addItemComponent: async (itemId: number, componentId: number, servingsPerItem: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('item_components')
            .insert({
              item_id: itemId,
              component_id: componentId,
              servings_per_item: servingsPerItem,
            });

          if (error) throw error;

          // Refetch item components
          const { data } = await supabase
            .from('item_components')
            .select('*, component:components(*)');

          set(state => ({
            itemComponents: data || [],
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to add item component',
            loading: false 
          });
        }
      },

      removeItemComponent: async (itemId: number, componentId: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('item_components')
            .delete()
            .eq('item_id', itemId)
            .eq('component_id', componentId);

          if (error) throw error;

          set(state => ({
            itemComponents: state.itemComponents.filter(
              ic => !(ic.item_id === itemId && ic.component_id === componentId)
            ),
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to remove item component',
            loading: false 
          });
        }
      },

      // Supplier Orders
      createSupplierOrder: async (locationId: number, supplierId: number, statusId: number) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('supplier_orders')
            .insert({
              location_id: locationId,
              supplier_id: supplierId,
              status_id: statusId,
            })
            .select('*, supplier:suppliers(*)')
            .single();

          if (error) throw error;

          set(state => ({
            supplierOrders: [...state.supplierOrders, data],
            loading: false,
          }));

          return data;
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to create supplier order',
            loading: false 
          });
          throw error;
        }
      },

      updateSupplierOrder: async (orderId: number, updates: Partial<SupplierOrder>) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('supplier_orders')
            .update(updates)
            .eq('id', orderId)
            .select('*, supplier:suppliers(*)')
            .single();

          if (error) throw error;

          set(state => ({
            supplierOrders: { ...state.supplierOrders, [orderId]: data },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to update supplier order',
            loading: false 
          });
        }
      },

      deleteSupplierOrder: async (orderId: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('supplier_orders')
            .delete()
            .eq('id', orderId);

          if (error) throw error;

          set(state => {
            const { [orderId]: deleted, ...rest } = state.supplierOrders;
            return { supplierOrders: rest, loading: false };
          });
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to delete supplier order',
            loading: false 
          });
        }
      },

      updateSupplierOrderStatus: async (orderId: number, statusId: number) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('supplier_orders')
            .update({ status_id: statusId, updated_at: new Date().toISOString() })
            .eq('id', orderId)
            .select('*, supplier:suppliers(*)')
            .single();

          if (error) throw error;

          set(state => ({
            supplierOrders: { ...state.supplierOrders, [orderId]: data },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to update supplier order status',
            loading: false 
          });
        }
      },

      addSupplierOrderItem: async (orderId: number, ingredientId: number, gramsPerPackage: number, pricePerPackage: number, quantity?: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('supplier_order_items')
            .insert({
              order_id: orderId,
              ingredient_id: ingredientId,
              grams_per_package: gramsPerPackage,
              price_per_package: pricePerPackage,
              quantity: quantity,
            });

          if (error) throw error;

          // Refetch supplier order items
          const { data } = await supabase
            .from('supplier_order_items')
            .select('*, ingredient:ingredients(*)');

          set(state => ({
            supplierOrderItems: data || [],
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to add supplier order item',
            loading: false 
          });
        }
      },

      updateSupplierOrderItem: async (orderItemId: number, updates: Partial<SupplierOrderItem>) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('supplier_order_items')
            .update(updates)
            .eq('id', orderItemId)
            .select('*, ingredient:ingredients(*)')
            .single();

          if (error) throw error;

          set(state => ({
            supplierOrderItems: state.supplierOrderItems.map(item =>
              item.id === orderItemId ? data : item
            ),
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to update supplier order item',
            loading: false 
          });
        }
      },

      removeSupplierOrderItem: async (orderItemId: number) => {
        set({ loading: true });
        try {
          const { error } = await supabase
            .from('supplier_order_items')
            .delete()
            .eq('id', orderItemId);

          if (error) throw error;

          set(state => ({
            supplierOrderItems: state.supplierOrderItems.filter(item => item.id !== orderItemId),
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to remove supplier order item',
            loading: false 
          });
        }
      },

      // Transactions with automatic stock updates
      addInventoryTransaction: async (ingredientId: number, quantityGramsChange: number, transactionTypeId: number, notes?: string) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('inventory_transactions')
            .insert({
              location_ingredient_id: ingredientId,
              quantity_grams_change: quantityGramsChange,
              transaction_type_id: transactionTypeId,
              notes: notes,
            })
            .select('*, ingredient:ingredients(*)')
            .single();

          if (error) throw error;

          set(state => ({
            inventoryTransactions: [...state.inventoryTransactions, data],
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to add inventory transaction',
            loading: false 
          });
        }
      },

      addComponentTransaction: async (componentId: number, quantityServingsChanged: number, transactionTypeId: number, notes?: string) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('component_transactions')
            .insert({
              location_component_id: componentId,
              quantity_servings_changed: quantityServingsChanged,
              transaction_type_id: transactionTypeId,
              notes: notes,
            })
            .select('*, component:components(*)')
            .single();

          if (error) throw error;

          set(state => ({
            componentTransactions: [...state.componentTransactions, data],
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to add component transaction',
            loading: false 
          });
        }
      },

      // Stock receipt from supplier orders (automatically updates stock)
      receiveSupplierOrder: async (orderId: number, receivedItems: Array<{
        orderItemId: number;
        receivedQuantity: number;
      }>) => {
        set({ loading: true });
        try {
          // Update each received item
          for (const item of receivedItems) {
            const { error } = await supabase
              .from('supplier_order_items')
              .update({
                quantity: item.receivedQuantity,
              })
              .eq('id', item.orderItemId);

            if (error) throw error;
          }

          // Refetch supplier order items to update state
          const { data: updatedItems } = await supabase
            .from('supplier_order_items')
            .select('*, ingredient:ingredients(*)')
            .eq('order_id', orderId);

          set(state => ({
            supplierOrderItems: updatedItems || [],
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to receive supplier order',
            loading: false 
          });
        }
      },

      // Prep components (reduces ingredient stock, increases component stock)
      prepComponent: async (componentId: number, servings: number, locationId: number) => {
        set({ loading: true });
        try {
          // First get current component stock
          const { data: currentComponent, error: fetchError } = await supabase
            .from('location_components')
            .select('current_quantity')
            .eq('location_id', locationId)
            .eq('component_id', componentId)
            .single();

          if (fetchError) throw fetchError;

          // Update component stock
          const newQuantity = (currentComponent?.current_quantity || 0) + servings;
          const { data, error } = await supabase
            .from('location_components')
            .update({
              current_quantity: newQuantity,
            })
            .eq('location_id', locationId)
            .eq('component_id', componentId)
            .select('*, component:components(*, component_type:component_types(*))')
            .single();

          if (error) throw error;

          set(state => ({
            locationComponents: { ...state.locationComponents, [data.location_component_id]: data },
            loading: false,
          }));

          // Add component transaction
          await get().addComponentTransaction(componentId, servings, 1, `Prepared ${servings} servings`);
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to prep component',
            loading: false 
          });
        }
      },

      // Consume ingredients for direct use (reduces stock)
      consumeIngredients: async (locationId: number, ingredients: Array<{
        ingredientId: number;
        gramsUsed: number;
        reason: string;
      }>) => {
        set({ loading: true });
        try {
          // Process each ingredient consumption
          for (const ingredient of ingredients) {
            // First get current ingredient stock
            const { data: currentIngredient, error: fetchError } = await supabase
              .from('location_ingredients')
              .select('current_quantity')
              .eq('location_id', locationId)
              .eq('ingredient_id', ingredient.ingredientId)
              .single();

            if (fetchError) throw fetchError;

            // Update ingredient stock
            const newQuantity = Math.max(0, (currentIngredient?.current_quantity || 0) - ingredient.gramsUsed);
            const { data, error } = await supabase
              .from('location_ingredients')
              .update({
                current_quantity: newQuantity,
              })
              .eq('location_id', locationId)
              .eq('ingredient_id', ingredient.ingredientId)
              .select('*, ingredient:ingredients(*, zorgo_ingredient:zorgo_ingredients(*))')
              .single();

            if (error) throw error;

            // Update state
            set(state => ({
              locationIngredients: { ...state.locationIngredients, [data.location_ingredient_id]: data },
            }));

            // Add inventory transaction
            await get().addInventoryTransaction(ingredient.ingredientId, -ingredient.gramsUsed, 2, ingredient.reason);
          }

          set({ loading: false });
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to consume ingredients',
            loading: false 
          });
        }
      },

      // Analytics and derived data
      getInventoryAnalytics: (locationId: number) => {
        const lis = Object.values(get().locationIngredients).filter(li => li.location_id === locationId);
        let totalValue = 0;
        let lowStockCount = 0;
        let outOfStockCount = 0;
        lis.forEach(li => {
          const qty = Number(li.current_quantity) || 0;
          const price = Number(li.price_per_unit) || 0;
          totalValue += qty * price;
          if (qty === 0) outOfStockCount += 1;
          else if (qty <= (li.low_threshold || 0)) lowStockCount += 1;
        });
        const totalItems = lis.length;
        return { totalValue, lowStockCount, outOfStockCount, totalItems };
      },

      getCostBreakdown: (locationId: number) => {
        const costs: Record<string, number> = {};
        const receiveTxs = (get().combinedTransactions ?? []).filter(tx => tx.type === 'RECEIVE');
        
        // For now, provide sample data or estimate costs based on location ingredients
        const locationIngredients = get().locationIngredients || {};
        const ingredients = get().ingredients || {};
        const zorgoIngredients = get().zorgoIngredients || {};
        
        // If we have no receive transactions, generate sample data based on current inventory
        if (receiveTxs.length === 0) {
          Object.values(locationIngredients).forEach(li => {
            const ingredient = ingredients[li.ingredient_id];
            const zorgoIngredient = ingredient ? zorgoIngredients[ingredient.zorgo_ingredient_id] : null;
            if (zorgoIngredient) {
              // Estimate cost based on current quantity and a rough price per gram
              const estimatedPricePerGram = li.is_processed ? 0.05 : 0.02; // $0.05 for processed, $0.02 for raw
              const estimatedCost = (li.current_quantity || 0) * estimatedPricePerGram;
              costs[zorgoIngredient.name] = estimatedCost;
            }
          });
        } else {
          receiveTxs.forEach(tx => {
            // For actual transactions, use a reasonable price estimate
            const pricePerGram = 0.03; // $0.03 per gram average
            costs[tx.ingredient_name] = (costs[tx.ingredient_name] || 0) + (Math.abs(tx.quantity) * pricePerGram);
          });
        }
        
        const total = Object.values(costs).reduce((s, v) => s + v, 0) || 1;
        return Object.entries(costs).map(([ingredient, cost]) => ({ ingredient, cost, percentage: (cost / total) * 100 }));
      },

      getSupplierPerformance: (locationId: number) => {
        // Placeholder until supplier spend implemented
        return [];
      },

      // Fetch functions (missing from original)
      fetchLocationIngredients: async (locationId: number) => {
        set({ loading: true });
        try {
          // 1) Raw stock rows
          const { data: liData, error: liErr } = await supabase
            .from('location_ingredients')
            .select('*')
            .eq('location_id', locationId);

          if (liErr) throw liErr;

          if (!liData || liData.length === 0) {
            set({ locationIngredients: {}, loading: false });
            return;
          }

          // 2) Fetch ingredient metadata in bulk
          const ingredientIds = liData.map((row: any) => row.ingredient_id);

          const { data: ingData, error: ingErr } = await supabase
            .from('ingredients')
            .select('id, is_processed, zorgo_ingredient_id, zorgo_ingredient:zorgo_ingredients(name)')
            .in('id', ingredientIds);

          if (ingErr) throw ingErr;

          const ingDict = Object.fromEntries((ingData || []).map((ing: any) => [ing.id, ing]));

          // Only keep ingredients that belong to the current franchise (i.e. those that have corresponding metadata
          // in the `ingredients` table). Any rows without metadata are part of the global Zorgo catalogue and should
          // be excluded from the restaurant's inventory view.
          const normalised = liData
            .filter((row: any) => ingDict[row.ingredient_id])
            .map((row: any) => {
              const ing = ingDict[row.ingredient_id];
              return {
                location_ingredient_id: row.location_ingredient_id,
                location_id: row.location_id,
                ingredient_id: row.ingredient_id,
                current_quantity: Number(row.current_quantity) || 0,
                low_threshold: Number(row.low_threshold) || 0,
                zorgo_ingredient_id: ing.zorgo_ingredient_id,
                name: ing.zorgo_ingredient?.name ?? 'Unknown Ingredient',
                is_processed: ing.is_processed ?? false,
                category: null,
              };
            });

          set({
            locationIngredients: toRecord(normalised, 'location_ingredient_id'),
            loading: false,
          });
        } catch (error) {
          console.error('Failed to fetch location ingredients:', error);
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch location ingredients',
            loading: false 
          });
        }
      },

      fetchLocationComponents: async (locationId: number) => {
        set({ loading: true })
        try {
          // 1. Fetch location_components with joined component + type data
          const { data: lcData, error: lcErr } = await supabase
            
            .from('location_components')
            .select(`*, component:components(*, component_type:component_types(id,type_name))`)
            .eq('location_id', locationId)

          if (lcErr) throw lcErr

          // Separate dictionaries we will enrich state with
          const compDict: Record<number, any> = {}
          const typeDict: Record<number, any> = {}

          // Normalise location_components structure (store original fields)
          const normalisedLC = (lcData || []).map((row: any) => {
            if (row.component) {
              compDict[row.component.id] = {
                ...row.component,
              }
              if (row.component.component_type) {
                typeDict[row.component.component_type.id] = {
                  id: row.component.component_type.id,
                  name: row.component.component_type.type_name,
                }
              }
            }

            return {
              location_component_id: row.location_component_id,
              location_id: row.location_id,
              component_id: row.component_id,
              current_quantity: row.current_quantity_grams ?? 0,
              low_threshold: row.low_threshold,
            }
          })

          // 2. Fetch component_ingredients & component_containers for these components so UI can show ingredients & container info
          const compIds = Object.keys(compDict).map((id) => Number(id))
          if (compIds.length > 0) {
            const { data: ciData, error: ciErr } = await supabase
              
              .from('component_ingredients')
              .select('*')
              .in('component_id', compIds)

            if (ciErr) throw ciErr

            set((state) => ({
              componentIngredients: [...ciData, ...(state.componentIngredients ?? [])],
            }))

            // containers
            const { data: ccData, error: ccErr } = await supabase
              
              .from('component_containers')
              .select('*')
              .in('component_id', compIds)

            if (ccErr) throw ccErr

            set((state) => ({
              componentContainers: [...ccData, ...(state.componentContainers ?? [])],
            }))
          }

          // 3. Persist to state (note: current_quantity_grams mapped)
          set((state) => ({
            locationComponents: toRecord(normalisedLC, 'location_component_id'),
            components: { ...state.components, ...compDict },
            componentTypes: { ...state.componentTypes, ...typeDict },
            loading: false,
          }))
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to fetch location components',
            loading: false,
          })
        }
      },

      fetchSuppliers: async () => {
        set({ loading: true });
        try {
          // Query the staging schema explicitly so we fetch data from staging.suppliers
          const { data, error } = await supabase
            
            .from('suppliers')
            .select('*');

          if (error) throw error;

          // Add phone alias for compatibility
          const suppliersWithAlias = (data || []).map(supplier => ({
            ...supplier,
            phone: supplier.phone_number,
          }));

          set(state => ({
            suppliers: { ...state.suppliers, ...toRecord(suppliersWithAlias, 'id') },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch suppliers',
            loading: false 
          });
        }
      },

      fetchSupplierOrders: async (locationId: number) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('supplier_orders')
            .select('*, supplier:suppliers(*)')
            .eq('location_id', locationId);

          if (error) throw error;

          set(state => ({
            supplierOrders: { ...state.supplierOrders, ...toRecord(data || [], 'id') },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch supplier orders',
            loading: false 
          });
        }
      },

      fetchSupplierOrderItems: async (orderId: number) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .from('supplier_order_items')
            .select('*, ingredient:ingredients(*)')
            .eq('order_id', orderId);

          if (error) throw error;

          set(state => ({
            supplierOrderItems: [...state.supplierOrderItems, ...(data || [])],
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch supplier order items',
            loading: false 
          });
        }
      },

      fetchBaseItems: async () => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .schema('staging')
            .from('base_items')
            .select('*, category:categories(*)');

          if (error) throw error;

          set(state => ({
            baseItems: { ...state.baseItems, ...toRecord(data || [], 'base_item_id') },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch base items',
            loading: false 
          });
        }
      },

      fetchItems: async () => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .schema('staging')
            .from('items')
            .select('*, base_item:base_items(*, category:categories(*))');

          if (error) throw error;

          set(state => ({
            items: { ...state.items, ...toRecord(data || [], 'item_id') },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch items',
            loading: false 
          });
        }
      },

      fetchCategories: async () => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .schema('staging')
            .from('categories')
            .select('*');

          if (error) throw error;

          set(state => ({
            categories: { ...state.categories, ...toRecord(data || [], 'category_id') },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch categories',
            loading: false 
          });
        }
      },

      fetchItemRules: async () => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .schema('staging')
            .from('item_rules')
            .select('*');

          if (error) throw error;

          set(state => ({
            itemRules: { ...state.itemRules, ...toRecord(data || [], 'rule_id') },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch item rules',
            loading: false 
          });
        }
      },

      fetchItemRuleOptions: async () => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            .schema('staging')
            .from('item_rule_options')
            .select('*');

          if (error) throw error;

          set(state => ({
            itemRuleOptions: { ...state.itemRuleOptions, ...toRecord(data || [], 'option_id') },
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch item rule options',
            loading: false 
          });
        }
      },

      fetchZorgoIngredients: async () => {
        set({ loading: true });
        try {
          // Fetch the entire catalog with all descriptive columns. We request an extremely
          // high upper range to bypass PostgREST's default 1 000-row window. Adjust if the
          // catalogue ever exceeds this number.
          const { data, error } = await supabase
            .schema('staging')
            .from('zorgo_ingredients')
            .select('*')
            .range(0, 99999);

          if (error) throw error;

          set(state => ({
            zorgoIngredients: { ...state.zorgoIngredients, ...toRecord(data || [], 'id') },
            loading: false,
          }));
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to fetch zorgo ingredients',
            loading: false,
          });
        }
      },

      // NEW: PostgreSQL RPC Functions
      // Item & Component Management
      createItems: async (itemsData: ItemToCreate[]) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase.rpc('create_items', { p_items_data: itemsData });
          if (error) throw error;
          await get().fetchItems(); // Re-fetch all items
          return data;
        } catch (err: any) {
          set({ rpcError: err.message });
          return null;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      updateItemRpc: async (baseItemId: number, itemData: ItemToCreate) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { error } = await supabase.rpc('update_item', { p_base_item_id: baseItemId, p_item_data: itemData });
          if (error) throw error;
          await get().fetchItems(); // Re-fetch all items or specific item details
        } catch (err: any) {
          set({ rpcError: err.message });
          throw err; // Re-throw to allow component to catch
        } finally {
          set({ isCallingRpc: false });
        }
      },

      deleteItemRpc: async (baseItemId: number) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase.rpc('delete_item', { p_base_item_id: baseItemId });
          if (error) throw error;
          await get().fetchItems(); // Re-fetch items to reflect deletion/archiving
          return data; // Return status message
        } catch (err: any) {
          set({ rpcError: err.message });
          return null;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      // Component Management
      createComponentRpc: async (componentData: ComponentData, ingredientsData: ComponentIngredientData[]) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase.rpc('create_component', { p_component_data: componentData, p_ingredients_data: ingredientsData });
          if (error) throw error;
          await get().fetchBaseItems(); // Re-fetch components
          return data;
        } catch (err: any) {
          set({ rpcError: err.message });
          return null;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      updateComponentRpc: async (componentId: number, componentData: Partial<ComponentData>, ingredientsData: ComponentIngredientData[]) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { error } = await supabase.rpc('update_component', { p_component_id: componentId, p_component_data: componentData, p_ingredients_data: ingredientsData });
          if (error) throw error;
          await get().fetchBaseItems(); // Re-fetch components
        } catch (err: any) {
          set({ rpcError: err.message });
          throw err;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      deleteComponentRpc: async (componentId: number) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase.rpc('delete_component', { p_component_id: componentId });
          if (error) throw error;
          await get().fetchBaseItems(); // Re-fetch components
          return data;
        } catch (err: any) {
          set({ rpcError: err.message });
          return null;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      // Ingredient & Composition Management
      createIngredientRpc: async (franchiseId: number, zorgoId: number, isProcessed: boolean, constituents?: Constituent[]) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase.rpc('create_ingredient', { p_franchise_id: franchiseId, p_zorgo_ingredient_id: zorgoId, p_is_processed: isProcessed, p_constituents_data: constituents });
          if (error) throw error;
          await get().fetchBaseItems(); // Re-fetch ingredients
          return data;
        } catch (err: any) {
          set({ rpcError: err.message });
          return null;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      updateIngredientRpc: async (ingredientId: number, ingredientData: IngredientUpdateData) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { error } = await supabase.rpc('update_ingredient', { p_ingredient_id: ingredientId, p_ingredient_data: ingredientData });
          if (error) throw error;
          await get().fetchBaseItems(); // Re-fetch ingredients
        } catch (err: any) {
          set({ rpcError: err.message });
          throw err;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      deleteIngredientRpc: async (ingredientId: number) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase.rpc('delete_ingredient', { p_ingredient_id: ingredientId });
          if (error) throw error;
          await get().fetchBaseItems(); // Re-fetch ingredients
          return data;
        } catch (err: any) {
          set({ rpcError: err.message });
          return null;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      // Inventory & Transaction Management
      prepareComponent: async (locationId: number, componentId: number, servingsToPrepare: number) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { error } = await supabase.rpc('component_transaction', { p_location_id: locationId, p_component_id: componentId, p_servings_to_prepare: servingsToPrepare });
          if (error) throw error;
          await get().fetchLocationIngredients(locationId); // Re-fetch relevant inventory numbers
          await get().fetchLocationComponents(locationId);
        } catch (err: any) {
          set({ rpcError: err.message });
          throw err;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      adjustInventory: async (params: InventoryTransactionParams) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase.rpc('inventory_transaction', params);
          if (error) throw error;
          await get().fetchLocationIngredients(params.p_location_id); // Re-fetch relevant inventory
          await get().fetchLocationComponents(params.p_location_id);
          return data;
        } catch (err: any) {
          set({ rpcError: err.message });
          return null;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      // Order Management
      createSupplierOrderRpc: async (locationId: number, supplierId: number, statusId: number, orderItems: SupplierOrderItemData[]) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase.rpc('create_supplier_order', { p_location_id: locationId, p_supplier_id: supplierId, p_status_id: statusId, p_order_items_data: orderItems });
          if (error) throw error;
          await get().fetchSupplierOrders(locationId); // Re-fetch supplier orders
          return data;
        } catch (err: any) {
          set({ rpcError: err.message });
          return null;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      receiveSupplierOrderRpc: async (supplierOrderId: number, locationId: number) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { error } = await supabase.rpc('receive_supplier_order', { p_supplier_order_id: supplierOrderId, p_location_id: locationId });
          if (error) throw error;
          await get().fetchSupplierOrders(locationId); // Re-fetch supplier orders (to update status)
          await get().fetchLocationIngredients(locationId); // Refresh ingredient inventory
        } catch (err: any) {
          set({ rpcError: err.message });
          throw err;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      createCustomerOrder: async (orderData: OrderData, orderedItems: OrderedItem[]) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          // *** CRITICAL: Implement client-side or separate server-side stock check here ***
          // Ensure all components are available before calling RPC. Throw error if not.
          // Example: await useInventoryStore.getState().checkOrderStock(orderData.location_id, orderedItems);

          const { data, error } = await supabase.rpc('create_customer_order', { p_order_data: orderData, p_ordered_items_data: orderedItems });
          if (error) throw error;
          // Also refresh component inventory
          await get().fetchLocationComponents(orderData.location_id);
          return data;
        } catch (err: any) {
          set({ rpcError: err.message });
          return null;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      // Linking & Container Management
      assignComponentToContainer: async (componentId: number, containerId: number, netGrams: number, servingsPerContainer: number) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { error } = await supabase.rpc('assign_component_to_container', { p_component_id: componentId, p_container_id: containerId, p_net_grams: netGrams, p_servings_per_container: servingsPerContainer });
          if (error) throw error;
          // Optionally, re-fetch container assignments if displayed in UI
          // await get().fetchComponentContainers();
        } catch (err: any) {
          set({ rpcError: err.message });
          throw err;
        } finally {
          set({ isCallingRpc: false });
        }
      },

      // Fetch all ingredients (staging.ingredients) for cross-reference / processed mapping
      fetchIngredients: async () => {
        set({ loading: true })
        try {
          const { data, error } = await supabase
            .from('ingredients')
            .select('*')

          if (error) throw error

          set(state => ({
            ingredients: { ...state.ingredients, ...toRecord(data || [], 'id') },
            loading: false,
          }))
        } catch (err) {
          set({ error: err instanceof Error ? err.message : 'Failed to fetch ingredients', loading: false })
        }
      },

      fetchIngredientConstituents: async () => {
        set({ loading: true })
        try {
          const { data, error } = await supabase
            
            .from('ingredient_constituents')
            .select('*')

          if (error) throw error
          // simply store in componentIngredients for now
          set({ componentIngredients: data || [], loading: false })
        } catch (err) {
          set({ error: err instanceof Error ? err.message : 'Failed to fetch ingredient constituents', loading: false })
        }
      },

      fetchInventoryTransactions: async (locationId: number) => {
        console.log('Store: fetchInventoryTransactions started for location:', locationId)
        set({ loading: true });
        try {
          // 1) Fetch ingredient transactions
          // Get location_ingredients ids for this location
          console.log('Store: Fetching location_ingredients for location:', locationId)
          const { data: liIds, error: liErr } = await supabase
            .schema('staging')
            .from('location_ingredients')
            .select('location_ingredient_id, ingredient_id')
            .eq('location_id', locationId);

          if (liErr) {
            console.error('Store: Error fetching location_ingredients:', liErr)
            throw liErr;
          }
          console.log('Store: Found location_ingredients:', liIds?.length || 0)

          let ingredientTransactions: any[] = [];
          if (liIds && liIds.length > 0) {
            const idList = liIds.map((row: any) => row.location_ingredient_id);
            console.log('Store: Fetching inventory_transactions for ids:', idList.length)

            // Fetch inventory transactions
            const { data: txData, error: txErr } = await supabase
              .schema('staging')
              .from('inventory_transactions')
              .select('*')
              .in('location_ingredient_id', idList)
              .order('created_at', { ascending: false });

            if (txErr) {
              console.error('Store: Error fetching inventory_transactions:', txErr)
              throw txErr;
            }
            console.log('Store: Found inventory_transactions:', txData?.length || 0)

            // Map ingredient names via direct zorgo lookup
            const zorgoIngredientIdSet = new Set<number>();
            liIds.forEach((row: any) => zorgoIngredientIdSet.add(row.ingredient_id));
            console.log('Store: Fetching zorgo_ingredients for ids:', zorgoIngredientIdSet.size)

            const { data: zorgoData, error: zorgoErr } = await supabase
              .schema('staging')
              .from('zorgo_ingredients')
              .select('id, name')
              .in('id', Array.from(zorgoIngredientIdSet));

            if (zorgoErr) {
              console.error('Store: Error fetching zorgo_ingredients:', zorgoErr)
              throw zorgoErr;
            }
            console.log('Store: Found zorgo_ingredients:', zorgoData?.length || 0)

            const zorgoDict = Object.fromEntries((zorgoData || []).map((zi: any) => [zi.id, zi.name ?? 'Unknown']));

            const liIdToIngredientName: Record<number, string> = {};
            liIds.forEach((row: any) => {
              liIdToIngredientName[row.location_ingredient_id] = zorgoDict[row.ingredient_id] || 'Unknown';
            });

            // Updated transaction type mappings based on TRANSACTION_TYPES_REFERENCE.md
            const typeNames: Record<number, string> = {
              1: 'INITIAL_STOCK',
              2: 'SALE',
              3: 'RECEIVE',
              4: 'PREPARATION',
              5: 'WASTE',
              6: 'ADJUSTMENT',
              8: 'DEPLETION',
            };

            ingredientTransactions = (txData || []).map((tx: any) => ({
              id: tx.id,
              ingredient_name: liIdToIngredientName[tx.location_ingredient_id] || 'Unknown',
              type: typeNames[tx.transaction_type_id] || 'UNKNOWN',
              quantity: tx.quantity_grams_change,
              date: tx.created_at,
              user: 'System', // placeholder - can be enhanced later
            }));
            console.log('Store: Processed ingredient transactions:', ingredientTransactions.length)
          }

          // 2) Fetch component transactions
          // Get location_components ids for this location
          console.log('Store: Fetching location_components for location:', locationId)
          const { data: lcIds, error: lcErr } = await supabase
            .schema('staging')
            .from('location_components')
            .select('location_component_id, component_id')
            .eq('location_id', locationId);

          if (lcErr) {
            console.error('Store: Error fetching location_components:', lcErr)
            throw lcErr;
          }
          console.log('Store: Found location_components:', lcIds?.length || 0)

          let componentTransactions: any[] = [];
          if (lcIds && lcIds.length > 0) {
            const componentIdList = lcIds.map((row: any) => row.location_component_id);
            console.log('Store: Fetching component_transactions for ids:', componentIdList.length)

            // Fetch component transactions
            const { data: ctxData, error: ctxErr } = await supabase
              .schema('staging')
              .from('component_transactions')
              .select('*')
              .in('location_component_id', componentIdList)
              .order('created_at', { ascending: false });

            if (ctxErr) {
              console.error('Store: Error fetching component_transactions:', ctxErr)
              throw ctxErr;
            }
            console.log('Store: Found component_transactions:', ctxData?.length || 0)

            // Map component names
            const componentIdSet = new Set<number>();
            lcIds.forEach((row: any) => componentIdSet.add(row.component_id));
            console.log('Store: Fetching components for ids:', componentIdSet.size)

            const { data: componentData, error: componentErr } = await supabase
              .schema('staging')
              .from('components')
              .select('id, name')
              .in('id', Array.from(componentIdSet));

            if (componentErr) {
              console.error('Store: Error fetching components:', componentErr)
              throw componentErr;
            }
            console.log('Store: Found components:', componentData?.length || 0)

            const componentDict = Object.fromEntries((componentData || []).map((c: any) => [c.id, c.name ?? 'Unknown']));

            const lcIdToComponentName: Record<number, string> = {};
            lcIds.forEach((row: any) => {
              lcIdToComponentName[row.location_component_id] = componentDict[row.component_id] || 'Unknown';
            });

            componentTransactions = (ctxData || []).map((tx: any) => ({
              id: tx.id,
              component_name: lcIdToComponentName[tx.location_component_id] || 'Unknown',
              type: 'PREPARATION', // Component transactions are always preparation
              quantity: tx.quantity_servings_changed,
              date: tx.created_at,
              user: 'System', // placeholder - can be enhanced later
            }));
            console.log('Store: Processed component transactions:', componentTransactions.length)
          }

          // 3) Combine for legacy UI
          const combined = [...ingredientTransactions, ...componentTransactions].sort((a, b) => 
            new Date(b.date).getTime() - new Date(a.date).getTime()
          );
          console.log('Store: Combined transactions:', combined.length)

          console.log('Store: Setting transaction data in store')
          set({ 
            combinedTransactions: combined,
            uiIngredientTransactions: ingredientTransactions,
            uiComponentTransactions: componentTransactions,
            loading: false 
          });
          console.log('Store: fetchInventoryTransactions completed successfully')
        } catch (error) {
          console.error('Store: fetchInventoryTransactions error:', error);
          set({ error: 'Failed to fetch transactions', loading: false });
        }
      },

      // COMPREHENSIVE CRUD OPERATIONS FOR INVENTORY MANAGEMENT

      // === INGREDIENT MANAGEMENT ===
      
      // Create new ingredient (links to zorgo_ingredients)
      createIngredientFromZorgo: async (franchiseId: number, zorgoIngredientId: number, isProcessed: boolean = false) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase
            
            .from('ingredients')
            .insert({
              franchise_id: franchiseId,
              zorgo_ingredient_id: zorgoIngredientId,
              is_processed: isProcessed,
            })
            .select('*, zorgo_ingredient:zorgo_ingredients(*)')
            .single();

          if (error) throw error;

          set(state => ({
            ingredients: { ...state.ingredients, [data.id]: data },
            isCallingRpc: false,
          }));

          return data;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to create ingredient';
          set({ rpcError: message, isCallingRpc: false });
          throw error;
        }
      },

      // Initialize ingredient stock for a location
      initializeIngredientStock: async (locationId: number, ingredientId: number, initialQuantity: number = 0, lowThreshold: number = 1000) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase
            
            .from('location_ingredients')
            .insert({
              location_id: locationId,
              ingredient_id: ingredientId,
              current_quantity: initialQuantity,
              low_threshold: lowThreshold,
            })
            .select()
            .single();

          if (error) throw error;

          // Refresh location ingredients to get the new data with joined info
          await get().fetchLocationIngredients(locationId);

          set({ isCallingRpc: false });
          return data;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to initialize ingredient stock';
          set({ rpcError: message, isCallingRpc: false });
          throw error;
        }
      },

      // === COMPONENT MANAGEMENT ===
      
      // Create new component
      createComponentComplete: async (payload: {
        franchise_id: number;
        name: string;
        component_type_id: number;
        serving_weight: number;
        in_container: boolean;
        ingredients: Array<{
          ingredient_id: number;
          grams_per_serving: number;
        }>;
      }) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          // 1. Create the component
          const { data: component, error: componentError } = await supabase
            
            .from('components')
            .insert({
              franchise_id: payload.franchise_id,
              name: payload.name,
              component_type_id: payload.component_type_id,
              serving_weight: payload.serving_weight,
              in_container: payload.in_container,
            })
            .select('*, component_type:component_types(*)')
            .single();

          if (componentError) throw componentError;

          // 2. Add component ingredients
          if (payload.ingredients.length > 0) {
            const { error: ingredientsError } = await supabase
              
              .from('component_ingredients')
              .insert(
                payload.ingredients.map(ing => ({
                  component_id: component.id,
                  ingredient_id: ing.ingredient_id,
                  grams_per_serving: ing.grams_per_serving,
                }))
              );

            if (ingredientsError) throw ingredientsError;
          }

          // 3. Update state
          set(state => ({
            components: { ...state.components, [component.id]: component },
            isCallingRpc: false,
          }));

          // 4. Refresh component ingredients
          await get().fetchComponentIngredients();

          return component;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to create component';
          set({ rpcError: message, isCallingRpc: false });
          throw error;
        }
      },

      // Initialize component stock for a location
      initializeComponentStock: async (locationId: number, componentId: number, initialQuantity: number = 0, lowThreshold: number = 5) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase
            .from('location_components')
            .insert({
              location_id: locationId,
              component_id: componentId,
              current_quantity_grams: initialQuantity, // assuming grams for components
              low_threshold: lowThreshold,
            })
            .select()
            .single();

          if (error) throw error;

          await get().fetchLocationComponents(locationId);

          set({ isCallingRpc: false });
          return data;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to initialize component stock';
          set({ rpcError: message, isCallingRpc: false });
          throw error;
        }
      },

      // === SUPPLIER MANAGEMENT ===
      
      // Create supplier with full validation
      createSupplierComplete: async (payload: {
        location_id: number;
        name: string;
        email?: string;
        phone_number?: string;
        location: string;
        categories: string[];
      }) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          const { data, error } = await supabase
            
            .from('suppliers')
            .insert({
              location_id: payload.location_id,
              name: payload.name,
              email: payload.email,
              phone_number: payload.phone_number,
              location: payload.location,
              categories: payload.categories,
            })
            .select()
            .single();

          if (error) throw error;

          await get().fetchSuppliers();

          set({ isCallingRpc: false });
          return data;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to create supplier';
          set({ rpcError: message, isCallingRpc: false });
          throw error;
        }
      },

      // === TRANSACTION MANAGEMENT ===
      
      // Receive stock from supplier (updates inventory and creates transaction)
      receiveStockComplete: async (payload: {
        locationId: number;
        ingredientId: number;
        quantityGrams: number;
        cost: number;
        supplier?: string;
        notes?: string;
      }) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          // 1. Update ingredient stock
          const { data: currentStock, error: fetchError } = await supabase
            
            .from('location_ingredients')
            .select('current_quantity')
            .eq('location_id', payload.locationId)
            .eq('ingredient_id', payload.ingredientId)
            .single();

          if (fetchError) throw fetchError;

          const currentQty = Number(currentStock?.current_quantity ?? 0);
          const newQuantity = currentQty + payload.quantityGrams;

          const { error: updateError } = await supabase
            
            .from('location_ingredients')
            .update({
              current_quantity: newQuantity,
            })
            .eq('location_id', payload.locationId)
            .eq('ingredient_id', payload.ingredientId);

          if (updateError) throw updateError;

                     // 2. Create inventory transaction
           const { data: transaction, error: transactionError } = await supabase
             
             .from('inventory_transactions')
             .insert({
               location_ingredient_id: await get().getLocationIngredientId(payload.locationId, payload.ingredientId),
               quantity_grams_change: payload.quantityGrams,
               transaction_type_id: 3, // Stock Received
               notes: `Stock received${payload.supplier ? ` from ${payload.supplier}` : ''}${payload.notes ? ` - ${payload.notes}` : ''}`,
             })
             .select()
             .single();

          if (transactionError) throw transactionError;

          // 3. Refresh data
          await get().fetchLocationIngredients(payload.locationId);

          set({ isCallingRpc: false });
          return transaction;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to receive stock';
          set({ rpcError: message, isCallingRpc: false });
          throw error;
        }
      },

      // Log waste (reduces inventory and creates transaction)
      logWasteComplete: async (payload: {
        locationId: number;
        ingredientId: number;
        quantityGrams: number;
        reason: string;
        notes?: string;
      }) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          // 1. Update ingredient stock
          const { data: currentStock, error: fetchError } = await supabase
            
            .from('location_ingredients')
            .select('current_quantity')
            .eq('location_id', payload.locationId)
            .eq('ingredient_id', payload.ingredientId)
            .single();

          if (fetchError) throw fetchError;

          const currentQtyWaste = Number(currentStock?.current_quantity ?? 0);
          const newQuantity = Math.max(0, currentQtyWaste - payload.quantityGrams);

          const { error: updateError } = await supabase
            
            .from('location_ingredients')
            .update({
              current_quantity: newQuantity,
            })
            .eq('location_id', payload.locationId)
            .eq('ingredient_id', payload.ingredientId);

          if (updateError) throw updateError;

                     // 2. Create inventory transaction
           const { data: transaction, error: transactionError } = await supabase
             
             .from('inventory_transactions')
             .insert({
               location_ingredient_id: await get().getLocationIngredientId(payload.locationId, payload.ingredientId),
               quantity_grams_change: -payload.quantityGrams,
               transaction_type_id: 5, // Waste
               notes: `Waste - ${payload.reason}${payload.notes ? ` - ${payload.notes}` : ''}`,
             })
             .select()
             .single();

          if (transactionError) throw transactionError;

          // 3. Refresh data
          await get().fetchLocationIngredients(payload.locationId);

          set({ isCallingRpc: false });
          return transaction;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to log waste';
          set({ rpcError: message, isCallingRpc: false });
          throw error;
        }
      },

      // Prep component (reduces ingredient stock, increases component stock)
      prepComponentComplete: async (payload: {
        locationId: number;
        componentId: number;
        servings: number;
        notes?: string;
      }) => {
        set({ isCallingRpc: true, rpcError: null });
        try {
          // 1. Get component recipe
          const { data: recipe, error: recipeError } = await supabase
            
            .from('component_ingredients')
            .select('ingredient_id, grams_per_serving')
            .eq('component_id', payload.componentId);

          if (recipeError) throw recipeError;

          if (!recipe || recipe.length === 0) {
            throw new Error('No recipe found for this component');
          }

          // 2. Calculate total ingredient usage
          const ingredientUsage = recipe.map(r => ({
            ingredient_id: r.ingredient_id,
            total_grams: r.grams_per_serving * payload.servings,
          }));

          // 3. Update ingredient stocks
          for (const usage of ingredientUsage) {
            const { data: currentStock, error: fetchError } = await supabase
              
              .from('location_ingredients')
              .select('current_quantity')
              .eq('location_id', payload.locationId)
              .eq('ingredient_id', usage.ingredient_id)
              .single();

            if (fetchError) throw fetchError;

            const newQuantity = Math.max(0, (currentStock?.current_quantity || 0) - usage.total_grams);

            const { error: updateError } = await supabase
              
              .from('location_ingredients')
              .update({
                current_quantity: newQuantity,
              })
              .eq('location_id', payload.locationId)
              .eq('ingredient_id', usage.ingredient_id);

            if (updateError) throw updateError;

                         // Create ingredient transaction
             const { error: transactionError } = await supabase
               
               .from('inventory_transactions')
               .insert({
                 location_ingredient_id: await get().getLocationIngredientId(payload.locationId, usage.ingredient_id),
                 quantity_grams_change: -usage.total_grams,
                 transaction_type_id: 4, // Preparation
                 notes: `Used in prep - ${payload.servings} servings${payload.notes ? ` - ${payload.notes}` : ''}`,
               });

            if (transactionError) throw transactionError;
          }

          // 4. Get component serving weight
          const { data: component, error: componentError } = await supabase
            
            .from('components')
            .select('serving_weight')
            .eq('id', payload.componentId)
            .single();

          if (componentError) throw componentError;

          // 5. Update component stock
          const totalGrams = (component?.serving_weight || 0) * payload.servings;
          
          const { data: currentComponentStock, error: fetchComponentError } = await supabase
            
            .from('location_components')
            .select('current_quantity_grams')
            .eq('location_id', payload.locationId)
            .eq('component_id', payload.componentId)
            .single();

          if (fetchComponentError) throw fetchComponentError;

          const currentCompQty = Number(currentComponentStock?.current_quantity_grams ?? 0);
          const newComponentQuantity = currentCompQty + totalGrams;

          const { error: updateComponentError } = await supabase
            
            .from('location_components')
            .update({
              current_quantity_grams: newComponentQuantity,
            })
            .eq('location_id', payload.locationId)
            .eq('component_id', payload.componentId);

          if (updateComponentError) throw updateComponentError;

          // 6. Create component transaction
          const { data: componentTransaction, error: componentTransactionError } = await supabase
            
            .from('component_transactions')
            .insert({
              location_component_id: await get().getLocationComponentId(payload.locationId, payload.componentId),
              quantity_servings_changed: payload.servings,
              notes: `Prepared ${payload.servings} servings${payload.notes ? ` - ${payload.notes}` : ''}`,
            })
            .select()
            .single();

          if (componentTransactionError) throw componentTransactionError;

          // 7. Refresh data
          await get().fetchLocationIngredients(payload.locationId);
          await get().fetchLocationComponents(payload.locationId);

          set({ isCallingRpc: false });
          return componentTransaction;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to prep component';
          set({ rpcError: message, isCallingRpc: false });
          throw error;
        }
      },

      // === HELPER FUNCTIONS ===
      
      // Get location ingredient ID
      getLocationIngredientId: async (locationId: number, ingredientId: number): Promise<number> => {
        const { data, error } = await supabase
          
          .from('location_ingredients')
          .select('location_ingredient_id')
          .eq('location_id', locationId)
          .eq('ingredient_id', ingredientId)
          .single();

        if (error) throw error;
        return data.location_ingredient_id;
      },

      // Get location component ID
      getLocationComponentId: async (locationId: number, componentId: number): Promise<number> => {
        const { data, error } = await supabase
          
          .from('location_components')
          .select('location_component_id')
          .eq('location_id', locationId)
          .eq('component_id', componentId)
          .single();

        if (error) throw error;
        return data.location_component_id;
      },

      // === FETCH FUNCTIONS ===
      
      // Fetch component ingredients
      fetchComponentIngredients: async () => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            
            .from('component_ingredients')
            .select('*, ingredient:ingredients(*, zorgo_ingredient:zorgo_ingredients(*)), component:components(*)');

          if (error) throw error;

          set(state => ({
            componentIngredients: data || [],
            loading: false,
          }));
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch component ingredients',
            loading: false 
          });
        }
      },

      // === SUPPLIER ORDER MANAGEMENT ===
      
      // Create supplier order with items
      createSupplierOrderComplete: async (payload: {
        locationId: number;
        supplierId: number;
        items: Array<{
          ingredientId: number;
          gramsPerPackage: number;
          pricePerPackage: number;
          quantity: number;
        }>;
      }) => {
        set({ loading: true });
        try {
                     // 1. Create the order
           const { data: order, error: orderError } = await supabase
             
             .from('supplier_orders')
             .insert({
               location_id: payload.locationId,
               supplier_id: payload.supplierId,
               status_id: 1, // Pending (requires supplier_order_statuses setup)
             })
             .select()
             .single();

          if (orderError) throw orderError;

          // 2. Add order items
          const { error: itemsError } = await supabase
            
            .from('supplier_order_items')
            .insert(
              payload.items.map(item => ({
                order_id: order.id,
                ingredient_id: item.ingredientId,
                grams_per_package: item.gramsPerPackage,
                price_per_package: item.pricePerPackage,
                quantity: item.quantity,
              }))
            );

          if (itemsError) throw itemsError;

          // 3. Update state
          set(state => ({
            supplierOrders: { ...state.supplierOrders, [order.id]: order },
            loading: false,
          }));

          // 4. Refresh supplier orders
          await get().fetchSupplierOrders(payload.locationId);

          return order;
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to create supplier order',
            loading: false 
          });
          throw error;
        }
      },

      // === CONTAINER MANAGEMENT ===
      
      // Create container with proper validation
      createContainerComplete: async (payload: {
        location_id: number;
        name: string;
        weight_grams: number;
        container_type_id: number;
        notes?: string;
      }) => {
        set({ loading: true });
        try {
          const { data, error } = await supabase
            
            .from('containers')
            .insert({
              location_id: payload.location_id,
              name: payload.name,
              weight_grams: payload.weight_grams,
              container_type_id: payload.container_type_id,
              notes: payload.notes,
            })
            .select()
            .single();

          if (error) throw error;

          set(state => ({
            containers: { ...state.containers, [data.id]: data },
            loading: false,
          }));

          return data;
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to create container',
            loading: false 
          });
          throw error;
        }
      },
    }),
    {
      name: 'inventory-management-store',
    }
  )
);

export const useInventoryStore = useInventoryManagementStore; 