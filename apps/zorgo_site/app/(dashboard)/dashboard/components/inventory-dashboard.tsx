import React, { useState, useEffect } from 'react';
import useInventoryStore from '@/stores/inventory-store';
import useGlobalDataStore from '@/stores/global-data-store';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Package, AlertTriangle, TrendingUp, DollarSign } from "lucide-react";
import { UsageTrendChart } from './usage-trend-chart';
import { CostBreakdownChart } from './cost-breakdown-chart';
import { InventoryTable } from './inventory-table';
import { SupplierBreakdownChart } from './supplier-breakdown-chart';

export default function InventoryDashboard() {
  const { 
    init, 
    getInventoryItems, 
    getLowStockItems, 
    getMostUsedItem, 
    getWeeklySpend, 
    getUsageTrends, 
    getCostBreakdown, 
    getSupplierBreakdown, 
    getFilteredInventory,
    ui,
    analytics
  } = useInventoryStore();

  const { isInitialized: dataInitialized, isLoading: dataLoading } = useGlobalDataStore();

  const [selectedLocation, setSelectedLocation] = useState<number | null>(1); // Default to Warren location
  const [searchTerm, setSearchTerm] = useState('');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  useEffect(() => {
    // Only initialize inventory store if global data is ready
    if (dataInitialized) {
      // Force franchise 3 for Warren location access (temporary fix)
      const franchiseId = 3; // Warren location is in franchise 3
      const locationId = selectedLocation || undefined;
      init(franchiseId, locationId);
    }
  }, [init, selectedLocation, dataInitialized]);

  const inventoryItems = getInventoryItems();
  const lowStockItems = getLowStockItems();
  const mostUsedItem = getMostUsedItem();
  const weeklySpend = getWeeklySpend();
  const usageTrends = getUsageTrends(7);
  const costBreakdown = getCostBreakdown();
  const supplierBreakdown = getSupplierBreakdown();
  const filteredInventory = getFilteredInventory(searchTerm, showLowStockOnly);

  const totalInventory = inventoryItems.length;
  const totalLowStock = lowStockItems.length;
  const averageUsage = usageTrends.reduce((sum, trend) => sum + trend.usage, 0) / usageTrends.length;

  if (dataLoading || !dataInitialized) {
    return <div className="p-4">Loading inventory data...</div>;
  }

  if (ui.error) {
    return <div className="p-4 text-red-500">Error loading inventory: {ui.error}</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inventory Dashboard</h1>
          <p className="text-gray-600">
            Monitor stock levels and track ingredient usage across locations
          </p>
        </div>
        
        <div className="flex items-center space-x-4">
          <select 
            value={selectedLocation || ''} 
            onChange={(e) => setSelectedLocation(e.target.value ? parseInt(e.target.value) : null)}
            className="border rounded px-3 py-2"
          >
            <option value="">All Locations</option>
            <option value="1">Warren (341 ingredients)</option>
            <option value="2">Fartcorp (1 ingredient)</option>
            <option value="3">Jesus' Taco Shop (0 ingredients)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Inventory</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalInventory}</div>
            <p className="text-xs text-muted-foreground">
              Active ingredients and components
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Low Stock Items</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{totalLowStock}</div>
            <p className="text-xs text-muted-foreground">
              Items below threshold
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Most Used Item</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{mostUsedItem?.ingredient || 'N/A'}</div>
            <p className="text-xs text-muted-foreground">
              {mostUsedItem?.totalUsed || 'No usage data'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Weekly Spend</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${weeklySpend.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">
              Cost of goods used
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Usage Trends</CardTitle>
          </CardHeader>
          <CardContent>
            <UsageTrendChart data={usageTrends} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cost Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <CostBreakdownChart data={costBreakdown} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Inventory Details</CardTitle>
          <div className="flex items-center space-x-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search ingredients..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full border rounded px-3 py-2"
              />
            </div>
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={showLowStockOnly}
                onChange={(e) => setShowLowStockOnly(e.target.checked)}
              />
              <span className="text-sm">Low stock only</span>
            </label>
          </div>
        </CardHeader>
        <CardContent>
          <InventoryTable 
            data={filteredInventory} 
            onItemClick={(item) => console.log('Item clicked:', item)} 
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Supplier Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <SupplierBreakdownChart data={supplierBreakdown} />
        </CardContent>
      </Card>
    </div>
  );
} 