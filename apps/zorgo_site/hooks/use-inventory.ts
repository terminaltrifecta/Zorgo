import { useEffect, useState } from 'react';
import { useInventoryManagementStore } from '@/stores/inventory-management-store';
import { useLocations } from './use-locations';
import { 
  formatWeight, 
  formatPrice, 
  getStockLevel, 
  getStockStatusColor,
  calculateProfitMargin,
  type StockLevel 
} from '@/utils/inventory-utils';

// Hook for managing location-specific inventory
export function useLocationInventory(locationId?: number) {
  const { 
    locationIngredients, 
    locationComponents, 
    ingredients, 
    components,
    zorgoIngredients,
    componentTypes,
    loading, 
    error,
    fetchLocationIngredients,
    fetchLocationComponents,
    updateIngredientStock,
    updateComponentStock,
  } = useInventoryManagementStore();

  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(locationId || null);

  // Load data when location changes
  useEffect(() => {
    if (selectedLocationId) {
      fetchLocationIngredients(selectedLocationId);
      fetchLocationComponents(selectedLocationId);
    }
  }, [selectedLocationId, fetchLocationIngredients, fetchLocationComponents]);

  // Transform data for UI consumption with fallbacks for missing relationships
  const ingredientsList = Object.values(locationIngredients as Record<number, any>)
    .filter((item: any) => item.location_id === selectedLocationId)
    .map((item: any) => {
      const ingredient = ingredients[item.ingredient_id];
      const zorgoIngredient = ingredient ? zorgoIngredients[ingredient.zorgo_ingredient_id] : null;
      const stockLevel = getStockLevel(item.current_quantity || 0, item.low_threshold || 0);
      
      return {
        id: item.location_ingredient_id || item.id,
        ingredientId: item.ingredient_id,
        name: zorgoIngredient?.name || 'Unknown Ingredient',
        currentQuantity: item.current_quantity || 0,
        lowThreshold: item.low_threshold || 0,
        formattedQuantity: formatWeight(item.current_quantity || 0),
        stockLevel,
        statusColor: getStockStatusColor(stockLevel.status),
        isProcessed: ingredient?.is_processed || false,
      };
    });

  const componentsList = Object.values(locationComponents as Record<number, any>)
    .filter((item: any) => item.location_id === selectedLocationId)
    .map((item: any) => {
      const component = components[item.component_id];
      const componentType = component ? componentTypes[component.component_type_id] : null;
      const stockLevel = getStockLevel(item.current_quantity || 0, item.low_threshold || 0);
      
      return {
        id: item.location_component_id || item.id,
        componentId: item.component_id,
        name: component?.name || 'Unknown Component',
        type: componentType?.type_name || 'Unknown Type',
        currentQuantity: item.current_quantity || 0,
        lowThreshold: item.low_threshold || 0,
        formattedQuantity: `${item.current_quantity || 0} servings`,
        stockLevel,
        statusColor: getStockStatusColor(stockLevel.status),
        servingWeight: component?.serving_weight || 0,
        pricePerServing: component?.price_per_serving || 0,
        formattedPrice: formatPrice(component?.price_per_serving || 0),
      };
    });

  return {
    ingredientsList,
    componentsList,
    loading,
    error,
    selectedLocationId,
    setSelectedLocationId,
    updateIngredientStock,
    updateComponentStock,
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
  } = useInventoryManagementStore();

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
    loading,
    error,
    selectedLocationId,
    setSelectedLocationId,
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
    loading,
    error,
    fetchBaseItems,
    fetchItems,
    fetchCategories,
    fetchItemRules,
    fetchItemRuleOptions,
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
  }, [fetchBaseItems, fetchItems, fetchCategories, fetchItemRules, fetchItemRuleOptions]);

  // Transform base items with their variants
  const menuItemsList = Object.values(baseItems).map(baseItem => {
    const variants = Object.values(items).filter((item: any) => item.base_item_id === baseItem.base_item_id);
    const category = baseItem.category_id ? categories[baseItem.category_id] : null;
    
    return {
      id: baseItem.base_item_id,
      name: baseItem.name,
      category: category?.name || 'Uncategorized',
      categoryId: baseItem.category_id,
      variants: variants.map((variant: any) => ({
        id: variant.item_id,
        name: variant.name,
        price: variant.price || 0,
        formattedPrice: formatPrice(variant.price || 0),
        status: variant.status_id,
      })),
      variantCount: variants.length,
      // Calculate average price
      averagePrice: variants.length > 0 
        ? variants.reduce((sum: number, v: any) => sum + (v.price || 0), 0) / variants.length
        : 0,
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