import { useEffect, useState } from 'react';
import { useInventoryManagementStore } from '@/stores/inventory-management-store';
import { useSupplierStore } from '@/stores/supplier-store';
import { useLocations } from './use-locations';
import { 
  formatWeight, 
  formatPrice, 
  getStockLevel, 
  getStockStatusColor,
  calculateProfitMargin,
  formatQuantityWithUnit,
  type StockLevel 
} from '@/utils/inventory-utils';

// Hook for managing location-specific inventory
export function useLocationInventory(locationId?: number) {
  const { 
    locationIngredients, 
    locationComponents, 
    ingredients, 
    components,
    items,
    zorgoIngredients,
    componentTypes,
    componentContainers,
    loading, 
    error,
    fetchLocationIngredients,
    fetchLocationComponents,
    updateIngredientStock,
    updateComponentStock,
    fetchZorgoIngredients,
    fetchItems,
  } = useInventoryManagementStore();

  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(locationId || null);

  // Load data when location changes
  useEffect(() => {
    // Pull the zorgo ingredients catalog for name resolution
    fetchZorgoIngredients();
    // Fetch menu items for the Items tab
    fetchItems();

    if (selectedLocationId) {
      fetchLocationIngredients(selectedLocationId);
      fetchLocationComponents(selectedLocationId);
    }
  }, [selectedLocationId, fetchLocationIngredients, fetchLocationComponents, fetchZorgoIngredients, fetchItems]);

  // Transform data for UI consumption with direct zorgo_ingredient relationship
  const ingredientsList = Object.values(locationIngredients as Record<number, any>)
    .filter((item: any) => item.location_id === selectedLocationId)
    .map((item: any) => {
      const stockLevel = getStockLevel(item.current_quantity || 0, item.low_threshold || 0);
      
      const ingredientName = item.name || 'Unknown Ingredient';
      return {
        id: item.location_ingredient_id || item.id,
        ingredientId: item.ingredient_id,
        name: ingredientName,
        currentQuantity: item.current_quantity || 0,
        lowThreshold: item.low_threshold || 0,
        formattedQuantity: formatQuantityWithUnit(item.current_quantity || 0, ingredientName),
        stockLevel,
        statusColor: getStockStatusColor(stockLevel.status),
        isProcessed: item.is_processed ?? false, // is_processed is now directly populated in the store
        unit: item.is_processed ? 'servings' : 'g',
        pricePerUnit: item.price_per_unit ?? null,
        category: item.category ?? null,
      };
    });

  const componentsList = Object.values(locationComponents as Record<number, any>)
    .filter((item: any) => item.location_id === selectedLocationId)
    .map((item: any) => {
      const component = components[item.component_id];
      const componentType = component ? componentTypes[component.component_type_id] : null;

      // Containers assigned to this component
      const containersForComponent = (componentContainers || []).filter((cc: any) => cc.component_id === item.component_id);

      const servingWeight = component?.serving_weight || 1; // grams per serving, default 1 to avoid /0
      const currentServings = (item.current_quantity || 0) / servingWeight;
      const thresholdServings = (item.low_threshold || 0) / servingWeight;

      const stockLevel = getStockLevel(currentServings, thresholdServings);
      const containerCount = containersForComponent.length;
      
      return {
        id: item.location_component_id || item.id,
        componentId: item.component_id,
        name: component?.name || 'Unknown Component',
        type: (componentType as any)?.name ?? (componentType as any)?.type_name ?? 'Unknown Type',
        currentQuantity: currentServings,
        lowThreshold: thresholdServings,
        formattedQuantity: `${currentServings.toFixed(1)} servings${containerCount ? ` (${containerCount} containers)` : ''}`,
        stockLevel,
        statusColor: getStockStatusColor(stockLevel.status),
        servingWeight,
        pricePerServing: component?.price_per_serving || 0,
        formattedPrice: formatPrice(component?.price_per_serving || 0),
        containerCount,
      };
    });

  // Transform items for the Items tab
  const itemsList = Object.values(items as Record<number, any>).map((item: any) => ({
    id: item.item_id,
    name: item.name,
    price: (item.price || 0) / 100, // Convert from cents to dollars
    category: item.base_item?.category || { name: "Uncategorized" },
    baseItemId: item.base_item_id,
    createdAt: item.created_at,
    statusId: item.status_id,
  }));

  return {
    ingredientsList,
    componentsList,
    itemsList,
    loading,
    error,
    selectedLocationId,
    setSelectedLocationId,
    updateIngredientStock,
    updateComponentStock,
    refetch: () => {
      if (selectedLocationId) {
        fetchLocationIngredients(selectedLocationId);
        fetchLocationComponents(selectedLocationId);
      }
      fetchItems();
    },
  };
}

// Hook for supplier management
export function useSupplierManagement(locationId?: number) {
  const {
    suppliers,
    supplierOrders,
    supplierOrderItems,
    loading,
    error,
    fetchSuppliers,
    fetchSupplierOrders,
    fetchSupplierOrderItems,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    createSupplierOrder,
    updateSupplierOrder,
    deleteSupplierOrder,
    addSupplierOrderItem,
    updateSupplierOrderItem,
    removeSupplierOrderItem,
  } = useSupplierStore();

  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(locationId || null);

  useEffect(() => {
    fetchSuppliers();
    if (selectedLocationId) {
      fetchSupplierOrders(selectedLocationId);
    }
  }, [selectedLocationId, fetchSuppliers, fetchSupplierOrders]);

  // Transform suppliers data
  const suppliersList = Object.values(suppliers).map(supplier => ({
    id: supplier.id,
    name: supplier.name,
    email: supplier.email,
    phone: supplier.phone_number || supplier.phone || null,
    address: supplier.address,
    categories: supplier.categories || [],
    // Calculate metrics from orders
    orderCount: Object.values(supplierOrders).filter(order => order.supplier_id === supplier.id).length,
    totalSpent: Object.values(supplierOrders)
      .filter(order => order.supplier_id === supplier.id)
      .reduce((sum, order) => sum + (order.total_amount || 0), 0),
    lastOrderDate: Object.values(supplierOrders)
      .filter(order => order.supplier_id === supplier.id)
      .sort((a, b) => new Date(b.order_date || '').getTime() - new Date(a.order_date || '').getTime())[0]?.order_date,
  }));

  // Transform orders data
  const ordersList = Object.values(supplierOrders)
    .filter(order => !selectedLocationId || order.location_id === selectedLocationId)
    .map(order => {
      const supplier = suppliers[order.supplier_id];
      const orderItems = Object.values(supplierOrderItems).filter(item => item.order_id === order.id);
      
      return {
        id: order.id,
        supplierId: order.supplier_id,
        supplierName: supplier?.name || 'Unknown',
        orderDate: order.order_date,
        expectedDelivery: order.order_date,
        status: order.status_id ? `status_${order.status_id}` : 'pending',
        totalAmount: order.total_amount || 0,
        formattedTotal: formatPrice(order.total_amount || 0),
        itemCount: orderItems.length,
        items: orderItems,
      };
    });

  return {
    suppliersList,
    ordersList,
    supplierOrderItems,
    loading,
    error,
    selectedLocationId,
    setSelectedLocationId,
    fetchSupplierOrders,
    fetchSupplierOrderItems,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    createSupplierOrder,
    updateSupplierOrder,
    deleteSupplierOrder,
    addSupplierOrderItem,
    updateSupplierOrderItem,
    removeSupplierOrderItem,
  };
}

// Hook for menu management
export function useMenuManagement() {
  const {
    baseItems,
    items,
    categories,
    itemRules,
    itemRuleOptions,
    components,
    componentTypes,
    zorgoIngredients,
    loading,
    error,
    fetchBaseItems,
    fetchItems,
    fetchCategories,
    fetchItemRules,
    fetchItemRuleOptions,
    fetchZorgoIngredients,
    createBaseItem,
    updateBaseItem,
    deleteBaseItem,
    createItem,
    updateItem,
    deleteItem,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useInventoryManagementStore();

  useEffect(() => {
    fetchBaseItems();
    fetchItems();
    fetchCategories();
    fetchItemRules();
    fetchItemRuleOptions();
    fetchZorgoIngredients();
  }, [fetchBaseItems, fetchItems, fetchCategories, fetchItemRules, fetchItemRuleOptions, fetchZorgoIngredients]);

  // Transform items to show individual variants instead of base items
  const menuItemsList = Object.values(items).map((item: any) => {
    const baseItem = baseItems[item.base_item_id];
    const category = baseItem?.category_id ? categories[baseItem.category_id] : null;
    
    return {
      id: item.item_id,
      name: item.name, // Show variant name instead of base item name
      category: category?.name || 'Uncategorized',
      categoryId: baseItem?.category_id,
      variants: [{
        id: item.item_id,
        name: item.name,
        price: item.price || 0,
        formattedPrice: formatPrice(item.price || 0),
        status: item.status_id,
      }],
      variantCount: 1,
      averagePrice: item.price || 0,
    };
  });

  // Transform categories with item counts
  const categoriesList = Object.values(categories).map(category => ({
    id: category.category_id,
    name: category.name,
    franchiseId: category.franchise_id,
    itemCount: Object.values(baseItems).filter(item => item.category_id === category.category_id).length,
  }));

  // Transform components list
  const componentsList = Object.values(components).map(component => {
    const componentType = componentTypes[component.component_type_id];
    return {
      id: component.id,
      name: component.name,
      type: componentType?.type_name || 'Unknown',
      servingWeight: component.serving_weight || 0,
      pricePerServing: component.price_per_serving || 0,
      formattedPrice: formatPrice(component.price_per_serving || 0),
      formattedWeight: formatWeight(component.serving_weight || 0),
    };
  });

  return {
    menuItemsList,
    categoriesList,
    componentsList,
    zorgoIngredients,
    loading,
    error,
    createBaseItem,
    updateBaseItem,
    deleteBaseItem,
    createItem,
    updateItem,
    deleteItem,
    createCategory,
    updateCategory,
    deleteCategory,
  };
}

// Hook for inventory analytics
export function useInventoryAnalytics(locationId?: number) {
  const {
    locationIngredients,
    locationComponents,
    ingredients,
    components,
    zorgoIngredients,
    getInventoryAnalytics,
    getCostBreakdown,
    getSupplierPerformance,
  } = useInventoryManagementStore();

  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(locationId || null);

  // Calculate analytics
  const analytics = selectedLocationId ? getInventoryAnalytics(selectedLocationId) : null;
  const costBreakdown = selectedLocationId ? getCostBreakdown(selectedLocationId) : [];
  const supplierPerformance = selectedLocationId ? getSupplierPerformance(selectedLocationId) : [];

  // Calculate low stock items
  const lowStockItems = selectedLocationId 
    ? Object.values(locationIngredients)
        .filter(item => item.location_id === selectedLocationId)
        .map(item => {
          const ingredient = ingredients[item.ingredient_id];
          const zorgoIngredient = ingredient ? zorgoIngredients[ingredient.zorgo_ingredient_id] : null;
          const stockLevel = getStockLevel(item.current_quantity, item.low_threshold);
          
          return {
            id: item.location_ingredient_id,
            name: zorgoIngredient?.name || 'Unknown',
            currentQuantity: item.current_quantity,
            lowThreshold: item.low_threshold,
            formattedQuantity: formatWeight(item.current_quantity),
            stockLevel,
            statusColor: getStockStatusColor(stockLevel.status),
          };
        })
        .filter(item => item.stockLevel.status === 'low-stock' || item.stockLevel.status === 'out-of-stock')
    : [];

  return {
    analytics,
    costBreakdown,
    supplierPerformance,
    lowStockItems,
    selectedLocationId,
    setSelectedLocationId,
  };
}

// Hook for transaction management
export function useTransactionManagement() {
  const {
    addInventoryTransaction,
    addComponentTransaction,
    receiveSupplierOrder,
    prepComponent,
    consumeIngredients,
    loading,
    error,
  } = useInventoryManagementStore();

  const [isProcessing, setIsProcessing] = useState(false);

  const handleReceiveOrder = async (orderId: number, receivedItems: Array<{
    orderItemId: number;
    receivedQuantity: number;
  }>) => {
    setIsProcessing(true);
    try {
      await receiveSupplierOrder(orderId, receivedItems);
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePrepComponent = async (componentId: number, servings: number, locationId: number) => {
    setIsProcessing(true);
    try {
      await prepComponent(componentId, servings, locationId);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConsumeIngredients = async (locationId: number, ingredients: Array<{
    ingredientId: number;
    gramsUsed: number;
    reason: string;
  }>) => {
    setIsProcessing(true);
    try {
      await consumeIngredients(locationId, ingredients);
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    addInventoryTransaction,
    addComponentTransaction,
    handleReceiveOrder,
    handlePrepComponent,
    handleConsumeIngredients,
    loading: loading || isProcessing,
    error,
  };
} 