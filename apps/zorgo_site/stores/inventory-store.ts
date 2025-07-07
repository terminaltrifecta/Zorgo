import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { supabase } from '@/lib/supabase';
import {
  type InventoryStoreState,
  type IngredientWithStock,
  type ComponentWithStock,
  type ItemWithComponents,
  type SupplierWithOrders,
  type Container,
  type Category,
  type ComponentType,
  type InventoryUnit,
  type ItemStatus,
  type ZorgoIngredient,
  type InventoryUIState,
  type InventoryMetrics,
  type StockAlert,
  type Ingredient,
  type Component,
  type Item,
  type Supplier,
  type LocationIngredientsStock,
  type LocationComponentsStock,
  type IngredientTransaction,
  type ComponentTransaction,
  type ComponentIngredient,
  type ComponentContainer,
  type ItemComponent,
  type SupplierOrder,
  type SupplierStatus,
} from '@/interface';

// Helper to convert array to record keyed by ID
const toRecord = <T extends { [key: string]: any }>(
  array: T[],
  key: keyof T
): Record<string | number, T> => {
  return array.reduce((acc, item) => {
    acc[item[key]] = item;
    return acc;
  }, {} as Record<string | number, T>);
};

// Dashboard data interfaces
export interface InventoryItem {
  id: number;
  ingredient: string;
  totalUsed: string;
  remaining: number;
  costPerUnit: number;
  totalCost: number;
  threshold: number;
  usedIn: string[];
  supplier: string;
  lastReceived: string;
  unit: string;
  isLowStock: boolean;
}

export interface UsageTrend {
  date: string;
  usage: number;
  predicted?: boolean;
}

export interface CostBreakdown {
  ingredient: string;
  cost: number;
  percentage: number;
}

export interface SupplierBreakdown {
  supplier: string;
  cost: number;
  percentage: number;
}

interface InventoryActions {
  // Core actions
  init: (franchiseId: number, locationId?: number) => Promise<void>;
  cleanup: () => void;
  refetch: () => Promise<void>;
  
  // CRUD operations
  createIngredient: (payload: Partial<Ingredient>) => Promise<void>;
  updateIngredient: (ingredientId: number, payload: Partial<Ingredient>) => Promise<void>;
  deleteIngredient: (ingredientId: number) => Promise<void>;
  
  createComponent: (payload: Partial<Component>) => Promise<void>;
  updateComponent: (componentId: number, payload: Partial<Component>) => Promise<void>;
  deleteComponent: (componentId: number) => Promise<void>;
  
  createItem: (payload: Partial<Item>) => Promise<void>;
  updateItem: (itemId: number, payload: Partial<Item>) => Promise<void>;
  deleteItem: (itemId: number) => Promise<void>;
  
  createSupplier: (payload: Partial<Supplier>) => Promise<void>;
  updateSupplier: (supplierId: number, payload: Partial<Supplier>) => Promise<void>;
  deleteSupplier: (supplierId: number) => Promise<void>;
  
  // Stock management
  updateIngredientStock: (locationId: number, ingredientId: number, quantity: number, lowThreshold: number) => Promise<void>;
  updateComponentStock: (locationId: number, componentId: number, quantity: number, lowThreshold: number) => Promise<void>;
  
  // Transactions
  addIngredientTransaction: (ingredientId: number, quantityChanged: number, notes?: string) => Promise<void>;
  addComponentTransaction: (componentId: number, quantityChanged: number, notes: string) => Promise<void>;
  
  // Relationships
  addComponentIngredient: (componentId: number, ingredientId: number, gramsPerItem: number) => Promise<void>;
  removeComponentIngredient: (componentId: number, ingredientId: number) => Promise<void>;
  addComponentContainer: (componentId: number, containerId: number, netGrams: number, servingsPerContainer: number) => Promise<void>;
  removeComponentContainer: (componentId: number, containerId: number) => Promise<void>;
  addItemComponent: (itemId: number, componentId: number, servingsPerItem: number) => Promise<void>;
  removeItemComponent: (itemId: number, componentId: number) => Promise<void>;
  
  // UI actions
  setSelectedLocation: (locationId: number | null) => void;
  setSelectedTab: (tab: InventoryUIState['selectedTab']) => void;
  setFilters: (filters: Partial<InventoryUIState['filters']>) => void;
  setSortBy: (sortBy: InventoryUIState['sortBy']) => void;
  clearError: () => void;
  
  // Analytics
  refreshAnalytics: () => void;
  refreshAlerts: () => void;

  // Dashboard utility functions
  getInventoryItems: () => InventoryItem[];
  getLowStockItems: () => InventoryItem[];
  getMostUsedItem: () => InventoryItem | null;
  getWeeklySpend: () => number;
  getUsageTrends: (days?: number) => UsageTrend[];
  getCostBreakdown: () => CostBreakdown[];
  getSupplierBreakdown: () => SupplierBreakdown[];
  getFilteredInventory: (search?: string, lowStockOnly?: boolean) => InventoryItem[];
  getIngredientById: (id: number) => IngredientWithStock | null;
  getComponentById: (id: number) => ComponentWithStock | null;
  getItemById: (id: number) => ItemWithComponents | null;
  getSupplierById: (id: number) => SupplierWithOrders | null;
  getSuppliers: () => SupplierWithOrders[];
  getCategories: () => Category[];
  getInventoryUnits: () => InventoryUnit[];
}

const useInventoryStore = create<InventoryStoreState & InventoryActions>()(
  devtools(
    (set, get) => {
      let currentFranchiseId: number | null = null;
      let currentLocationId: number | null = null;

      const setLoading = (loading: boolean) => {
        set((state) => ({ ui: { ...state.ui, loading } }));
      };

      const setError = (error: string | null) => {
        set((state) => ({ ui: { ...state.ui, error } }));
      };

      // Fetch all inventory data
      const fetchInventoryData = async (franchiseId: number, locationId?: number) => {
        setLoading(true);
        try {
          const [
            ingredientsResult,
            componentsResult,
            itemsResult,
            suppliersResult,
            containersResult,
            categoriesResult,
            componentTypesResult,
            inventoryUnitsResult,
            itemStatusesResult,
            zorgoIngredientsResult,
            ingredientStockResult,
            componentStockResult,
            ingredientTransactionsResult,
            componentTransactionsResult,
            componentIngredientsResult,
            componentContainersResult,
            itemComponentsResult,
            supplierOrdersResult,
            supplierStatusesResult,
          ] = await Promise.all([
            supabase.schema('staging').from('ingredients').select('*'),
            supabase.schema('staging').from('components').select('*').eq('franchise_id', franchiseId),
            supabase.schema('staging').from('items').select('*').eq('franchise_id', franchiseId),
            supabase.schema('staging').from('suppliers').select('*'),
            supabase.schema('staging').from('containers').select('*'),
            supabase.schema('staging').from('categories').select('*'),
            supabase.schema('staging').from('component_types').select('*'),
            supabase.schema('staging').from('inventory_units').select('*'),
            supabase.schema('staging').from('item_statuses').select('*'),
            supabase.schema('staging').from('zorgo_ingredients').select('*'),
            supabase.schema('staging').from('location_ingredients_stock').select('*'),
            supabase.schema('staging').from('location_components_stock').select('*'),
            supabase.schema('staging').from('ingredient_transactions').select('*'),
            supabase.schema('staging').from('component_transactions').select('*'),
            supabase.schema('staging').from('component_ingredients').select('*'),
            supabase.schema('staging').from('component_containers').select('*'),
            supabase.schema('staging').from('item_components').select('*'),
            supabase.schema('staging').from('supplier_orders').select('*'),
            supabase.schema('staging').from('supplier_status').select('*'),
          ]);

          // Check for errors
          const results = [
            ingredientsResult, componentsResult, itemsResult, suppliersResult,
            containersResult, categoriesResult, componentTypesResult, inventoryUnitsResult,
            itemStatusesResult, zorgoIngredientsResult, ingredientStockResult,
            componentStockResult, ingredientTransactionsResult, componentTransactionsResult,
            componentIngredientsResult, componentContainersResult, itemComponentsResult,
            supplierOrdersResult, supplierStatusesResult
          ];

          for (const result of results) {
            if (result.error) throw result.error;
          }

          // Filter by location if specified
          const filterByLocation = (data: any[], locationField: string) => 
            locationId ? data.filter(item => item[locationField] === locationId) : data;

          // Convert to records
          const ingredients = toRecord(ingredientsResult.data || [], 'ingredient_id');
          const components = toRecord(componentsResult.data || [], 'component_id');
          const items = toRecord(itemsResult.data || [], 'item_id');
          const suppliers = toRecord(suppliersResult.data || [], 'supplier_id');
          const containers = toRecord(containersResult.data || [], 'container_id');
          const categories = toRecord(categoriesResult.data || [], 'category_id');
          const componentTypes = toRecord(componentTypesResult.data || [], 'component_type_id');
          const inventoryUnits = toRecord(inventoryUnitsResult.data || [], 'unit_id');
          const itemStatuses = toRecord(itemStatusesResult.data || [], 'status_id');
          const zorgoIngredients = toRecord(zorgoIngredientsResult.data || [], 'zorgo_ingredient_id');

          // Stock data
          const ingredientStock = toRecord(
            filterByLocation(ingredientStockResult.data || [], 'location_id'),
            'component_stock_id'
          );
          const componentStock = toRecord(
            filterByLocation(componentStockResult.data || [], 'location_id'),
            'stock_id'
          );

          // Transactions and relationships
          const ingredientTransactions = ingredientTransactionsResult.data || [];
          const componentTransactions = componentTransactionsResult.data || [];
          const componentIngredients = componentIngredientsResult.data || [];
          const componentContainers = componentContainersResult.data || [];
          const itemComponents = itemComponentsResult.data || [];
          const supplierOrders = supplierOrdersResult.data || [];
          const supplierStatuses = supplierStatusesResult.data || [];

          // Enrich entities
          const enrichedIngredients: Record<number, IngredientWithStock> = {};
          const enrichedComponents: Record<number, ComponentWithStock> = {};
          const enrichedItems: Record<number, ItemWithComponents> = {};
          const enrichedSuppliers: Record<number, SupplierWithOrders> = {};

          // Enrich ingredients
          Object.values(ingredients).forEach(ingredient => {
            const stock = Object.values(ingredientStock).find(
              s => s.ingredient_id === ingredient.ingredient_id
            );
            const transactions = ingredientTransactions.filter(
              t => t.ingredient_id === ingredient.ingredient_id
            );
            
            enrichedIngredients[ingredient.ingredient_id] = {
              ...ingredient,
              stock,
              transactions,
            };
          });

          // Enrich components
          Object.values(components).forEach(component => {
            const stock = Object.values(componentStock).find(
              s => s.component_id === component.component_id
            );
            const componentType = component.component_type_id 
              ? componentTypes[component.component_type_id] 
              : undefined;
            const ingredients = componentIngredients.filter(
              ci => ci.component_id === component.component_id
            );
            const containers = componentContainers.filter(
              cc => cc.component_id === component.component_id
            );
            const transactions = componentTransactions.filter(
              t => t.component_id === component.component_id
            );

            enrichedComponents[component.component_id] = {
              ...component,
              stock,
              component_type: componentType,
              ingredients,
              ingredient_details: ingredients.map(ci => 
                enrichedIngredients[ci.ingredient_id]
              ).filter(Boolean),
              containers,
              container_details: containers.map(cc => 
                containers[cc.container_id]
              ).filter(Boolean),
              transactions,
            };
          });

          // Enrich items
          Object.values(items).forEach(item => {
            const components = itemComponents.filter(
              ic => ic.item_id === item.item_id
            );
            const status = itemStatuses[item.status_id];
            const category = item.category_id ? categories[item.category_id] : undefined;

            enrichedItems[item.item_id] = {
              ...item,
              components,
              component_details: components.map(ic => 
                enrichedComponents[ic.component_id]
              ).filter(Boolean),
              status,
              category,
            };
          });

          // Enrich suppliers
          Object.values(suppliers).forEach(supplier => {
            const orders = supplierOrders.filter(
              so => so.supplier_id === supplier.supplier_id
            );
            const orderStatuses = supplierStatuses.filter(
              ss => orders.some(o => o.supplier_order_id === ss.supplier_order_id)
            );

            enrichedSuppliers[supplier.supplier_id] = {
              ...supplier,
              orders,
              order_statuses: orderStatuses,
            };
          });

          set({
            ingredients: enrichedIngredients,
            components: enrichedComponents,
            items: enrichedItems,
            suppliers: enrichedSuppliers,
            containers,
            categories,
            componentTypes,
            inventoryUnits,
            itemStatuses,
            zorgoIngredients,
          });

          // Update analytics and alerts
          get().refreshAnalytics();
          get().refreshAlerts();

        } catch (error) {
          console.error('Failed to fetch inventory data:', error);
          setError(error instanceof Error ? error.message : 'Failed to fetch inventory data');
        } finally {
          setLoading(false);
        }
      };

      return {
        // Initial state
        ingredients: {},
        components: {},
        items: {},
        suppliers: {},
        containers: {},
        categories: {},
        componentTypes: {},
        inventoryUnits: {},
        itemStatuses: {},
        zorgoIngredients: {},
        ui: {
          selectedLocationId: null,
          selectedTab: 'ingredients',
          loading: false,
          error: null,
          filters: {
            search: '',
            category: null,
            lowStockOnly: false,
            supplier: null,
          },
          sortBy: {
            field: 'name',
            direction: 'asc',
          },
        },
        analytics: null,
        alerts: [],

        // Core actions
        init: async (franchiseId: number, locationId?: number) => {
          currentFranchiseId = franchiseId;
          currentLocationId = locationId || null;
          set((state) => ({ 
            ui: { ...state.ui, selectedLocationId: locationId || null } 
          }));
          await fetchInventoryData(franchiseId, locationId);
        },

        cleanup: () => {
          currentFranchiseId = null;
          currentLocationId = null;
          set({
            ingredients: {},
            components: {},
            items: {},
            suppliers: {},
            containers: {},
            categories: {},
            componentTypes: {},
            inventoryUnits: {},
            itemStatuses: {},
            zorgoIngredients: {},
            analytics: null,
            alerts: [],
          });
        },

        refetch: async () => {
          if (currentFranchiseId) {
            await fetchInventoryData(currentFranchiseId, currentLocationId || undefined);
          }
        },

        // CRUD operations for Ingredients
        createIngredient: async (payload: Partial<Ingredient>) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('ingredients')
              .insert(payload)
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => ({
                ingredients: {
                  ...state.ingredients,
                  [data.ingredient_id]: { ...data, stock: undefined, transactions: [] },
                },
              }));
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to create ingredient');
          } finally {
            setLoading(false);
          }
        },

        updateIngredient: async (ingredientId: number, payload: Partial<Ingredient>) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('ingredients')
              .update(payload)
              .eq('ingredient_id', ingredientId)
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => ({
                ingredients: {
                  ...state.ingredients,
                  [ingredientId]: { ...state.ingredients[ingredientId], ...data },
                },
              }));
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to update ingredient');
          } finally {
            setLoading(false);
          }
        },

        deleteIngredient: async (ingredientId: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema('staging')
              .from('ingredients')
              .delete()
              .eq('ingredient_id', ingredientId);

            if (error) throw error;

            set((state) => {
              const { [ingredientId]: _, ...remainingIngredients } = state.ingredients;
              return { ingredients: remainingIngredients };
            });
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to delete ingredient');
          } finally {
            setLoading(false);
          }
        },

        // CRUD operations for Components
        createComponent: async (payload: Partial<Component>) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('components')
              .insert(payload)
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => ({
                components: {
                  ...state.components,
                  [data.component_id]: { 
                    ...data, 
                    stock: undefined, 
                    ingredients: [],
                    containers: [],
                    transactions: [] 
                  },
                },
              }));
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to create component');
          } finally {
            setLoading(false);
          }
        },

        updateComponent: async (componentId: number, payload: Partial<Component>) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('components')
              .update(payload)
              .eq('component_id', componentId)
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => ({
                components: {
                  ...state.components,
                  [componentId]: { ...state.components[componentId], ...data },
                },
              }));
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to update component');
          } finally {
            setLoading(false);
          }
        },

        deleteComponent: async (componentId: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema('staging')
              .from('components')
              .delete()
              .eq('component_id', componentId);

            if (error) throw error;

            set((state) => {
              const { [componentId]: _, ...remainingComponents } = state.components;
              return { components: remainingComponents };
            });
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to delete component');
          } finally {
            setLoading(false);
          }
        },

        // CRUD operations for Items
        createItem: async (payload: Partial<Item>) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('items')
              .insert(payload)
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => ({
                items: {
                  ...state.items,
                  [data.item_id]: { ...data, components: [] },
                },
              }));
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to create item');
          } finally {
            setLoading(false);
          }
        },

        updateItem: async (itemId: number, payload: Partial<Item>) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('items')
              .update(payload)
              .eq('item_id', itemId)
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => ({
                items: {
                  ...state.items,
                  [itemId]: { ...state.items[itemId], ...data },
                },
              }));
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to update item');
          } finally {
            setLoading(false);
          }
        },

        deleteItem: async (itemId: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema('staging')
              .from('items')
              .delete()
              .eq('item_id', itemId);

            if (error) throw error;

            set((state) => {
              const { [itemId]: _, ...remainingItems } = state.items;
              return { items: remainingItems };
            });
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to delete item');
          } finally {
            setLoading(false);
          }
        },

        // CRUD operations for Suppliers
        createSupplier: async (payload: Partial<Supplier>) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('suppliers')
              .insert(payload)
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => ({
                suppliers: {
                  ...state.suppliers,
                  [data.supplier_id]: { ...data, orders: [], order_statuses: [] },
                },
              }));
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to create supplier');
          } finally {
            setLoading(false);
          }
        },

        updateSupplier: async (supplierId: number, payload: Partial<Supplier>) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('suppliers')
              .update(payload)
              .eq('supplier_id', supplierId)
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => ({
                suppliers: {
                  ...state.suppliers,
                  [supplierId]: { ...state.suppliers[supplierId], ...data },
                },
              }));
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to update supplier');
          } finally {
            setLoading(false);
          }
        },

        deleteSupplier: async (supplierId: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema('staging')
              .from('suppliers')
              .delete()
              .eq('supplier_id', supplierId);

            if (error) throw error;

            set((state) => {
              const { [supplierId]: _, ...remainingSuppliers } = state.suppliers;
              return { suppliers: remainingSuppliers };
            });
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to delete supplier');
          } finally {
            setLoading(false);
          }
        },

        // Stock Management
        updateIngredientStock: async (locationId: number, ingredientId: number, quantity: number, lowThreshold: number) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('location_ingredients_stock')
              .upsert({
                location_id: locationId,
                ingredient_id: ingredientId,
                current_quantity: quantity,
                low_threshold: lowThreshold,
              })
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => {
                const existingIngredient = state.ingredients[ingredientId];
                if (!existingIngredient) return state;
                
                return {
                  ingredients: {
                    ...state.ingredients,
                    [ingredientId]: {
                      ...existingIngredient,
                      stock: data,
                    },
                  },
                };
              });
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to update ingredient stock');
          } finally {
            setLoading(false);
          }
        },

        updateComponentStock: async (locationId: number, componentId: number, quantity: number, lowThreshold: number) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('location_components_stock')
              .upsert({
                location_id: locationId,
                component_id: componentId,
                current_quantity: quantity,
                low_threshold: lowThreshold,
              })
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => {
                const existingComponent = state.components[componentId];
                if (!existingComponent) return state;
                
                return {
                  components: {
                    ...state.components,
                    [componentId]: {
                      ...existingComponent,
                      stock: data,
                    },
                  },
                };
              });
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to update component stock');
          } finally {
            setLoading(false);
          }
        },

        // Transactions
        addIngredientTransaction: async (ingredientId: number, quantityChanged: number, notes?: string) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('ingredient_transactions')
              .insert({
                ingredient_id: ingredientId,
                quantity_grams_change: quantityChanged,
                notes: notes || 'Stock adjustment',
              })
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => {
                const existingIngredient = state.ingredients[ingredientId];
                if (!existingIngredient) return state;
                
                return {
                  ingredients: {
                    ...state.ingredients,
                    [ingredientId]: {
                      ...existingIngredient,
                      transactions: [...(existingIngredient.transactions || []), data],
                    },
                  },
                };
              });
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to add ingredient transaction');
          } finally {
            setLoading(false);
          }
        },

        addComponentTransaction: async (componentId: number, quantityChanged: number, notes: string) => {
          setLoading(true);
          try {
            const { data, error } = await supabase
              .schema('staging')
              .from('component_transactions')
              .insert({
                component_id: componentId,
                quantity_changed: quantityChanged,
                notes,
              })
              .select()
              .single();

            if (error) throw error;

            if (data) {
              set((state) => {
                const existingComponent = state.components[componentId];
                if (!existingComponent) return state;
                
                return {
                  components: {
                    ...state.components,
                    [componentId]: {
                      ...existingComponent,
                      transactions: [...(existingComponent.transactions || []), data],
                    },
                  },
                };
              });
            }
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to add component transaction');
          } finally {
            setLoading(false);
          }
        },

        // Relationships
        addComponentIngredient: async (componentId: number, ingredientId: number, gramsPerItem: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema('staging')
              .from('component_ingredients')
              .insert({
                component_id: componentId,
                ingredient_id: ingredientId,
                grams_per_item: gramsPerItem,
              });

            if (error) throw error;
            await get().refetch();
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to add component ingredient');
          } finally {
            setLoading(false);
          }
        },

        removeComponentIngredient: async (componentId: number, ingredientId: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema('staging')
              .from('component_ingredients')
              .delete()
              .eq('component_id', componentId)
              .eq('ingredient_id', ingredientId);

            if (error) throw error;
            await get().refetch();
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to remove component ingredient');
          } finally {
            setLoading(false);
          }
        },

        addComponentContainer: async (componentId: number, containerId: number, netGrams: number, servingsPerContainer: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema('staging')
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
            await get().refetch();
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to add component container');
          } finally {
            setLoading(false);
          }
        },

        removeComponentContainer: async (componentId: number, containerId: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema('staging')
              .from('component_containers')
              .delete()
              .eq('component_id', componentId)
              .eq('container_id', containerId);

            if (error) throw error;
            await get().refetch();
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to remove component container');
          } finally {
            setLoading(false);
          }
        },

        addItemComponent: async (itemId: number, componentId: number, servingsPerItem: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema('staging')
              .from('item_components')
              .insert({
                item_id: itemId,
                component_id: componentId,
                servings_per_item: servingsPerItem,
              });

            if (error) throw error;
            await get().refetch();
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to add item component');
          } finally {
            setLoading(false);
          }
        },

        removeItemComponent: async (itemId: number, componentId: number) => {
          setLoading(true);
          try {
            const { error } = await supabase
              .schema('staging')
              .from('item_components')
              .delete()
              .eq('item_id', itemId)
              .eq('component_id', componentId);

            if (error) throw error;
            await get().refetch();
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Failed to remove item component');
          } finally {
            setLoading(false);
          }
        },

        // UI Actions
        setSelectedLocation: (locationId: number | null) => {
          currentLocationId = locationId;
          set((state) => ({
            ui: { ...state.ui, selectedLocationId: locationId },
          }));
        },

        setSelectedTab: (tab: InventoryUIState['selectedTab']) => {
          set((state) => ({
            ui: { ...state.ui, selectedTab: tab },
          }));
        },

        setFilters: (filters: Partial<InventoryUIState['filters']>) => {
          set((state) => ({
            ui: {
              ...state.ui,
              filters: { ...state.ui.filters, ...filters },
            },
          }));
        },

        setSortBy: (sortBy: InventoryUIState['sortBy']) => {
          set((state) => ({
            ui: {
              ...state.ui,
              sortBy,
            },
          }));
        },

        clearError: () => {
          set((state) => ({
            ui: { ...state.ui, error: null },
          }));
        },

        // Analytics
        refreshAnalytics: () => {
          const state = get();
          const ingredients = Object.values(state.ingredients);
          const components = Object.values(state.components);

          const totalIngredients = ingredients.length;
          const lowStockIngredients = ingredients.filter(
            ing => ing.stock && ing.stock.current_quantity <= ing.stock.low_threshold
          ).length;

          const totalComponents = components.length;
          const lowStockComponents = components.filter(
            comp => comp.stock && comp.stock.current_quantity <= comp.stock.low_threshold
          ).length;

          const analytics: InventoryMetrics = {
            totalIngredients,
            lowStockIngredients,
            totalComponents,
            lowStockComponents,
            totalValue: 0, // TODO: Implement value calculation
            lastUpdated: new Date().toISOString(),
          };

          set({ analytics });
        },

        refreshAlerts: () => {
          const state = get();
          const alerts: StockAlert[] = [];

          // Check ingredient alerts
          Object.values(state.ingredients).forEach(ingredient => {
            if (ingredient.stock && ingredient.stock.current_quantity <= ingredient.stock.low_threshold) {
              alerts.push({
                id: `ingredient-${ingredient.ingredient_id}`,
                type: 'ingredient',
                entity_id: ingredient.ingredient_id,
                entity_name: ingredient.name,
                current_quantity: ingredient.stock.current_quantity,
                low_threshold: ingredient.stock.low_threshold,
                location_id: ingredient.stock.location_id,
                location_name: 'Unknown', // Would need location lookup
                severity: ingredient.stock.current_quantity === 0 ? 'critical' : 'low',
              });
            }
          });

          // Check component alerts
          Object.values(state.components).forEach(component => {
            if (component.stock && component.stock.current_quantity <= component.stock.low_threshold) {
              alerts.push({
                id: `component-${component.component_id}`,
                type: 'component',
                entity_id: component.component_id,
                entity_name: component.name,
                current_quantity: component.stock.current_quantity,
                low_threshold: component.stock.low_threshold,
                location_id: component.stock.location_id,
                location_name: 'Unknown', // Would need location lookup
                severity: component.stock.current_quantity === 0 ? 'critical' : 'low',
              });
            }
          });

          set({ alerts });
        },

        // Dashboard utility functions
        getInventoryItems: () => {
          const state = get();
          const items: InventoryItem[] = [];
          
          Object.values(state.ingredients).forEach(ingredient => {
            if (ingredient.stock) {
              // Calculate usage from transactions (last 7 days)
              const recentTransactions = (ingredient.transactions || [])
                .filter(t => {
                  const transactionDate = new Date(t.created_at);
                  const weekAgo = new Date();
                  weekAgo.setDate(weekAgo.getDate() - 7);
                  return transactionDate >= weekAgo;
                });
              
              const totalUsed = recentTransactions.reduce((sum, t) => sum + Math.abs(t.quantity_grams_change), 0);
              const costPerUnit = 1.5; // TODO: Get from pricing data
              const totalCost = totalUsed * costPerUnit;
              
              // Get items that use this ingredient
              const usedInItems = Object.values(state.items)
                .filter(item => 
                  item.component_details?.some(comp => 
                    (comp as ComponentWithStock).ingredients?.some(ci => ci.ingredient_id === ingredient.ingredient_id)
                  )
                )
                .map(item => item.name);

              // Get supplier info
              const supplier = Object.values(state.suppliers)
                .find(s => s.location_id === ingredient.stock!.location_id);
              
              // Get last transaction date
              const lastTransaction = ingredient.transactions?.[0];
              const lastReceived = lastTransaction 
                ? new Date(lastTransaction.created_at).toISOString().split('T')[0]
                : 'N/A';

              items.push({
                id: ingredient.ingredient_id,
                ingredient: ingredient.name,
                totalUsed: `${totalUsed.toFixed(1)} g`,
                remaining: ingredient.stock.current_quantity,
                costPerUnit,
                totalCost,
                threshold: ingredient.stock.low_threshold,
                usedIn: usedInItems,
                supplier: supplier ? supplier.supplier_name : 'Unknown',
                lastReceived,
                unit: 'g',
                isLowStock: ingredient.stock.current_quantity <= ingredient.stock.low_threshold,
              });
            }
          });

          return items;
        },

        getLowStockItems: () => {
          return get().getInventoryItems().filter(item => item.isLowStock);
        },

        getMostUsedItem: () => {
          const items = get().getInventoryItems();
          if (items.length === 0) return null;
          
          return items.reduce((prev, current) => {
            const prevUsage = parseFloat(prev.totalUsed);
            const currentUsage = parseFloat(current.totalUsed);
            return currentUsage > prevUsage ? current : prev;
          });
        },

        getWeeklySpend: () => {
          return get().getInventoryItems().reduce((sum, item) => sum + item.totalCost, 0);
        },

        getUsageTrends: (days = 7) => {
          const state = get();
          const trends: UsageTrend[] = [];
          
          // Generate mock trend data based on transactions
          for (let i = days - 1; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            
            // Calculate usage for this date from transactions
            const dayTransactions = Object.values(state.ingredients)
              .flatMap(ing => ing.transactions || [])
              .filter(t => {
                const transactionDate = new Date(t.created_at);
                return transactionDate.toDateString() === date.toDateString();
              });
            
            const dailyUsage = dayTransactions.reduce((sum, t) => sum + Math.abs(t.quantity_grams_change), 0);
            
            trends.push({
              date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
              usage: Math.round(dailyUsage / 100), // Convert to reasonable units
            });
          }
          
          return trends;
        },

        getCostBreakdown: () => {
          const items = get().getInventoryItems();
          const totalCost = items.reduce((sum, item) => sum + item.totalCost, 0);
          
          return items
            .sort((a, b) => b.totalCost - a.totalCost)
            .slice(0, 5)
            .map(item => ({
              ingredient: item.ingredient,
              cost: item.totalCost,
              percentage: totalCost > 0 ? Math.round((item.totalCost / totalCost) * 100) : 0,
            }));
        },

        getSupplierBreakdown: () => {
          const items = get().getInventoryItems();
          const supplierMap = new Map<string, number>();
          
          items.forEach(item => {
            const current = supplierMap.get(item.supplier) || 0;
            supplierMap.set(item.supplier, current + item.totalCost);
          });
          
          const totalCost = Array.from(supplierMap.values()).reduce((sum, cost) => sum + cost, 0);
          
          return Array.from(supplierMap.entries())
            .map(([supplier, cost]) => ({
              supplier,
              cost,
              percentage: totalCost > 0 ? Math.round((cost / totalCost) * 100) : 0,
            }))
            .sort((a, b) => b.cost - a.cost);
        },

        getFilteredInventory: (search = '', lowStockOnly = false) => {
          let items = get().getInventoryItems();
          
          if (search) {
            items = items.filter(item => 
              item.ingredient.toLowerCase().includes(search.toLowerCase())
            );
          }
          
          if (lowStockOnly) {
            items = items.filter(item => item.isLowStock);
          }
          
          return items;
        },

        getIngredientById: (id: number) => {
          const state = get();
          return state.ingredients[id] || null;
        },

        getComponentById: (id: number) => {
          const state = get();
          return state.components[id] || null;
        },

        getItemById: (id: number) => {
          const state = get();
          return state.items[id] || null;
        },

        getSupplierById: (id: number) => {
          const state = get();
          return state.suppliers[id] || null;
        },

        getSuppliers: () => {
          const state = get();
          return Object.values(state.suppliers);
        },

        getCategories: () => {
          const state = get();
          return Object.values(state.categories);
        },

        getInventoryUnits: () => {
          const state = get();
          return Object.values(state.inventoryUnits);
        },
      };
    },
    { name: 'inventory' }
  )
);

export default useInventoryStore;
