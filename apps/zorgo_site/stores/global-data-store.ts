import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { supabase } from '@/lib/supabase';
import type { UserFranchiseInfo } from '@/utils/async-utils';

// Central data types
export interface GlobalDataState {
  // Loading states
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
  
  // Franchise context
  franchiseInfo: UserFranchiseInfo | null;
  
  // Core data - keyed by ID for fast lookups
  zorgoIngredients: Record<number, any>;
  ingredients: Record<number, any>;
  components: Record<number, any>;
  componentTypes: Record<number, any>;
  baseItems: Record<number, any>;
  items: Record<number, any>;
  categories: Record<number, any>;
  suppliers: Record<number, any>;
  containers: Record<number, any>;
  locations: Record<number, any>;
  
  // Location-specific data
  locationIngredients: Record<number, any>;
  locationComponents: Record<number, any>;
  
  // Relationships
  componentIngredients: any[];
  componentContainers: any[]; // Raw data only - no joins
  itemComponents: any[];
  
  // Transactions
  ingredientTransactions: any[];
  componentTransactions: any[];
  supplierOrders: any[];
  supplierOrderItems: any[];
  
  // Employee/shift data
  employees: Record<number, any>;
  employeeRoles: Record<number, any>;
  shifts: Record<number, any>;
  employeeShifts: any[];
  workPeriods: any[];
  shiftStatuses: Record<number, any>;
  
  // Receipt/print data
  receiptComponents: any[];
  receiptTemplates: any[];
  receiptLayouts: any[];
  
  // Actions
  initializeAllData: (franchiseInfo: UserFranchiseInfo) => Promise<void>;
  clearData: () => void;
  setError: (error: string | null) => void;
  
  // Getters for easy access
  getLocationIngredients: (locationId: number) => any[];
  getLocationComponents: (locationId: number) => any[];
  getEmployeesByLocation: (locationId: number) => any[];
  getSuppliersByLocation: (locationId: number) => any[];
}

const useGlobalDataStore = create<GlobalDataState>()(
  devtools(
    (set, get) => ({
      // Initial state
      isInitialized: false,
      isLoading: false,
      error: null,
      franchiseInfo: null,
      
      // Core data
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
      
      // Location-specific data
      locationIngredients: {},
      locationComponents: {},
      
      // Relationships
      componentIngredients: [],
      componentContainers: [],
      itemComponents: [],
      
      // Transactions
      ingredientTransactions: [],
      componentTransactions: [],
      supplierOrders: [],
      supplierOrderItems: [],
      
      // Employee/shift data
      employees: {},
      employeeRoles: {},
      shifts: {},
      employeeShifts: [],
      workPeriods: [],
      shiftStatuses: {},
      
      // Receipt/print data
      receiptComponents: [],
      receiptTemplates: [],
      receiptLayouts: [],
      
      // Main initialization function
      initializeAllData: async (franchiseInfo: UserFranchiseInfo) => {
        if (get().isInitialized) return; // Prevent duplicate loading
        
        set({ isLoading: true, error: null, franchiseInfo });
        
        try {
          const franchiseId = franchiseInfo.franchise_id;
          
          console.log('🚀 Starting centralized data loading for franchise:', franchiseId);
          
          // BATCH 1: Core data with verified FK relationships
          const [
            zorgoIngredientsRes,
            ingredientsRes, // joins with zorgo_ingredients (FK exists)
            componentsRes, // joins with component_types (FK exists)
            componentTypesRes,
            baseItemsRes, // joins with categories (FK exists)
            itemsRes, // joins with base_items (FK exists)  
            categoriesRes,
            suppliersRes,
            containersRes,
            locationsRes,
          ] = await Promise.all([
            supabase.schema('staging').from('zorgo_ingredients').select('*'),
            supabase.schema('staging').from('ingredients').select('*, zorgo_ingredient:zorgo_ingredients(*)').eq('franchise_id', franchiseId),
            supabase.schema('staging').from('components').select('*, component_type:component_types(*)').eq('franchise_id', franchiseId),
            supabase.schema('staging').from('component_types').select('*'),
            supabase.schema('staging').from('base_items').select('*, category:categories(*)').eq('franchise_id', franchiseId),
            supabase.schema('staging').from('items').select('*, base_item:base_items(*)'),
            supabase.schema('staging').from('categories').select('*').eq('franchise_id', franchiseId),
            supabase.schema('staging').from('suppliers').select('*'),
            supabase.schema('staging').from('containers').select('*'),
            supabase.schema('staging').from('locations').select('*'),
          ]);
          
          // BATCH 2: Relationship tables (only those with FK constraints)
          const [
            componentIngredientsRes, // FK exists for both sides
            componentContainersRes, // NO FK - raw data only
            itemComponentsRes, // FK exists for both sides
            supplierOrdersRes, // FK exists to suppliers
          ] = await Promise.all([
            supabase.schema('staging').from('component_ingredients').select('*, ingredient:ingredients(*), component:components(*)'),
            supabase.schema('staging').from('component_containers').select('*'), // NO JOINS!
            supabase.schema('staging').from('item_components').select('*, component:components(*)'),
            supabase.schema('staging').from('supplier_orders').select('*, supplier:suppliers(*)'),
          ]);
          
          // BATCH 3: Location-specific data (FK verified)
          const locationPromises = franchiseInfo.user_locations.map(location => 
            Promise.all([
              // IMPORTANT: location_ingredients references zorgo_ingredients, not ingredients!
              supabase.schema('staging').from('location_ingredients').select('*').eq('location_id', location.location_id),
              supabase.schema('staging').from('location_components').select('*, component:components(*, component_type:component_types(*))').eq('location_id', location.location_id),
            ])
          );
          
          const locationResults = await Promise.all(locationPromises);
          
          // BATCH 4: Transactions and other data
          const [
            ingredientTransactionsRes,
            componentTransactionsRes,
            supplierOrderItemsRes,
            employeesRes,
            employeeRolesRes,
            shiftStatusesRes,
            receiptComponentsRes,
            receiptTemplatesRes,
            receiptLayoutsRes,
          ] = await Promise.all([
            supabase.schema('staging').from('ingredient_transactions').select('*'),
            supabase.schema('staging').from('component_transactions').select('*'),
            supabase.schema('staging').from('supplier_order_items').select('*'),
            supabase.schema('staging').from('employees').select('*'),
            supabase.schema('staging').from('employee_roles').select('*'),
            supabase.schema('staging').from('shift_statuses').select('*'),
            supabase.schema('staging').from('receipt_components').select('*'),
            supabase.schema('staging').from('receipt_templates').select('*'),
            supabase.schema('staging').from('receipt_layout').select('*'),
          ]);
          
          // Check for errors
          const allResponses = [
            zorgoIngredientsRes, ingredientsRes, componentsRes, componentTypesRes,
            baseItemsRes, itemsRes, categoriesRes, suppliersRes, containersRes,
            locationsRes, componentIngredientsRes, componentContainersRes,
            itemComponentsRes, supplierOrdersRes, ingredientTransactionsRes,
            componentTransactionsRes, supplierOrderItemsRes, employeesRes,
            employeeRolesRes, shiftStatusesRes, receiptComponentsRes,
            receiptTemplatesRes, receiptLayoutsRes
          ];
          
          const errors = allResponses.filter(res => res.error);
          if (errors.length > 0) {
            const errorMessages = errors.map((e, index) => `Query ${index}: ${e.error?.message || 'Unknown error'}`);
            console.error('❌ Data loading errors:', errorMessages);
            throw new Error(`Failed to load data: ${errorMessages.join(', ')}`);
          }
          
          // Helper function to convert arrays to records
          const toRecord = <T extends Record<string, any>>(array: T[], key: keyof T) => {
            return array.reduce((acc, item) => {
              acc[item[key]] = item;
              return acc;
            }, {} as Record<string | number, T>);
          };
          
          // Process location-specific data
          const locationIngredients: Record<number, any> = {};
          const locationComponents: Record<number, any> = {};
          
          locationResults.forEach(([locationIngredientsRes, locationComponentsRes], index) => {
            const location = franchiseInfo.user_locations[index];
            if (location) {
              const locationId = location.location_id;
              locationIngredients[locationId] = locationIngredientsRes.data || [];
              locationComponents[locationId] = locationComponentsRes.data || [];
            }
          });
          
          // Update state with all loaded data
          set({
            // Core data
            zorgoIngredients: toRecord(zorgoIngredientsRes.data || [], 'id'),
            ingredients: toRecord(ingredientsRes.data || [], 'id'),
            components: toRecord(componentsRes.data || [], 'id'),
            componentTypes: toRecord(componentTypesRes.data || [], 'id'),
            baseItems: toRecord(baseItemsRes.data || [], 'base_item_id'),
            items: toRecord(itemsRes.data || [], 'item_id'),
            categories: toRecord(categoriesRes.data || [], 'category_id'),
            suppliers: toRecord(suppliersRes.data || [], 'id'),
            containers: toRecord(containersRes.data || [], 'id'),
            locations: toRecord(locationsRes.data || [], 'location_id'),
            
            // Location-specific data
            locationIngredients,
            locationComponents,
            
            // Relationships
            componentIngredients: componentIngredientsRes.data || [],
            componentContainers: componentContainersRes.data || [],
            itemComponents: itemComponentsRes.data || [],
            
            // Transactions
            ingredientTransactions: ingredientTransactionsRes.data || [],
            componentTransactions: componentTransactionsRes.data || [],
            supplierOrders: supplierOrdersRes.data || [],
            supplierOrderItems: supplierOrderItemsRes.data || [],
            
            // Employee/shift data
            employees: toRecord(employeesRes.data || [], 'employee_id'),
            employeeRoles: toRecord(employeeRolesRes.data || [], 'role_id'),
            shiftStatuses: toRecord(shiftStatusesRes.data || [], 'status_id'),
            
            // Receipt/print data
            receiptComponents: receiptComponentsRes.data || [],
            receiptTemplates: receiptTemplatesRes.data || [],
            receiptLayouts: receiptLayoutsRes.data || [],
            
            // Update loading state
            isInitialized: true,
            isLoading: false,
            error: null,
          });
          
          console.log('✅ Centralized data loading completed successfully!');
          console.log('📊 Loaded data summary:', {
            zorgoIngredients: Object.keys(get().zorgoIngredients).length,
            ingredients: Object.keys(get().ingredients).length,
            components: Object.keys(get().components).length,
            suppliers: Object.keys(get().suppliers).length,
            employees: Object.keys(get().employees).length,
            locations: Object.keys(get().locations).length,
            locationIngredients: Object.keys(get().locationIngredients).length,
            locationComponents: Object.keys(get().locationComponents).length,
          });
          
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to initialize data';
          console.error('❌ Centralized data loading failed:', errorMessage);
          set({ error: errorMessage, isLoading: false });
        }
      },
      
      clearData: () => {
        set({
          isInitialized: false,
          isLoading: false,
          error: null,
          franchiseInfo: null,
          
          // Clear all data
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
          ingredientTransactions: [],
          componentTransactions: [],
          supplierOrders: [],
          supplierOrderItems: [],
          employees: {},
          employeeRoles: {},
          shifts: {},
          employeeShifts: [],
          workPeriods: [],
          shiftStatuses: {},
          receiptComponents: [],
          receiptTemplates: [],
          receiptLayouts: [],
        });
      },
      
      setError: (error: string | null) => {
        set({ error });
      },
      
      // Getter functions for easy access
      getLocationIngredients: (locationId: number) => {
        return get().locationIngredients[locationId] || [];
      },
      
      getLocationComponents: (locationId: number) => {
        return get().locationComponents[locationId] || [];
      },
      
      getEmployeesByLocation: (locationId: number) => {
        const employees = get().employees;
        return Object.values(employees).filter((emp: any) => emp.location_id === locationId);
      },
      
      getSuppliersByLocation: (locationId: number) => {
        // For now, return all suppliers - can be filtered later if needed
        return Object.values(get().suppliers);
      },
    }),
    { name: 'GlobalDataStore' }
  )
);

export default useGlobalDataStore; 