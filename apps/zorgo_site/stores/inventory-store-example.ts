// Example usage of the inventory store with the dashboard
// This shows how to integrate the store with the inventory dashboard

import React from 'react';
import useInventoryStore from './inventory-store';

// Example component that uses the inventory store
export const InventoryDashboardExample = () => {
  const {
    // Core store functions
    init,
    cleanup,
    ui,
    
    // Dashboard utility functions
    getInventoryItems,
    getLowStockItems,
    getMostUsedItem,
    getWeeklySpend,
    getUsageTrends,
    getCostBreakdown,
    getSupplierBreakdown,
    getFilteredInventory,
    
    // UI actions
    setSelectedLocation,
    setSelectedTab,
    setFilters,
    clearError,
  } = useInventoryStore();

  // Initialize the store when component mounts
  React.useEffect(() => {
    // Initialize with franchise ID 1 and location ID 123
    init(1, 123);
    
    return () => {
      cleanup();
    };
  }, []);

  // Get data for the dashboard
  const inventoryItems = getInventoryItems();
  const lowStockItems = getLowStockItems();
  const mostUsedItem = getMostUsedItem();
  const weeklySpend = getWeeklySpend();
  const usageTrends = getUsageTrends(7);
  const costBreakdown = getCostBreakdown();
  const supplierBreakdown = getSupplierBreakdown();

  // Example of filtering
  const filteredItems = getFilteredInventory('tomato', true); // Search for tomato, low stock only

  return {
    // Data for dashboard
    inventoryItems,
    lowStockItems,
    mostUsedItem,
    weeklySpend,
    usageTrends,
    costBreakdown,
    supplierBreakdown,
    filteredItems,
    
    // UI state
    loading: ui.loading,
    error: ui.error,
    selectedTab: ui.selectedTab,
    
    // Actions
    setSelectedLocation,
    setSelectedTab,
    setFilters,
    clearError,
  };
};

// Example of how to use the store in the actual dashboard component
export const useInventoryDashboard = () => {
  const store = useInventoryStore();
  
  // Initialize with current franchise and location
  React.useEffect(() => {
    // You would get these from your auth store or props
    const franchiseId = 1; // Get from auth store
    const locationId = 123; // Get from location selector
    
    store.init(franchiseId, locationId);
    
    return () => {
      store.cleanup();
    };
  }, []);

  return {
    // KPI data
    lowStockCount: store.getLowStockItems().length,
    mostUsedItem: store.getMostUsedItem(),
    weeklySpend: store.getWeeklySpend(),
    
    // Table data
    inventoryItems: store.getInventoryItems(),
    
    // Chart data
    usageTrends: store.getUsageTrends(),
    costBreakdown: store.getCostBreakdown(),
    supplierBreakdown: store.getSupplierBreakdown(),
    
    // UI state
    loading: store.ui.loading,
    error: store.ui.error,
    
    // Actions
    setSelectedLocation: store.setSelectedLocation,
    setFilters: store.setFilters,
    clearError: store.clearError,
  };
};

// Example of how to replace the mock data in the dashboard
export const replaceMockDataWithStore = () => {
  const store = useInventoryStore();
  
  // Instead of using mock data like this:
  // const inventoryData = [/* mock data */];
  
  // Use the store data:
  const inventoryData = store.getInventoryItems();
  const lowStockItems = store.getLowStockItems();
  const mostUsedItem = store.getMostUsedItem();
  const weeklySpend = store.getWeeklySpend();
  const usageChartData = store.getUsageTrends();
  const cogsData = store.getUsageTrends(5); // Last 5 days for COGS chart
  
  return {
    inventoryData,
    lowStockItems,
    mostUsedItem,
    weeklySpend,
    usageChartData,
    cogsData,
  };
}; 