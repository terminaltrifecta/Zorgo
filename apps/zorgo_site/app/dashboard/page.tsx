"use client";

import { useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { KPICards } from "@/components/dashboard/kpi-cards";
import { SalesQuantityChart } from "@/components/dashboard/sales-quantity-chart";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { QuantityRevenueChart } from "@/components/dashboard/quantity-revenue-chart";
import { LocationComparisonChart } from "@/components/dashboard/location-comparison-chart";
import { useDashboardStore } from "@/stores";

export default function Dashboard() {
  // Get data directly from store
  const performanceData = useDashboardStore(state => state.performanceData);
  const activeTab = useDashboardStore(state => state.activeTab);
  const error = useDashboardStore(state => state.error);
  const setActiveTab = useDashboardStore(state => state.setActiveTab);
  const initializeDashboard = useDashboardStore(state => state.initializeDashboard);

  // Calculate KPI data
  const totalSales = performanceData.reduce((sum, item) => sum + (item?.revenue || 0), 0);
  const totalItems = performanceData.reduce((sum, item) => sum + (item?.quantity || 0), 0);
  const averageOrderValue = totalItems > 0 ? Math.round((totalSales / totalItems) * 100) / 100 : 0;

  // Initialize dashboard on mount
  useEffect(() => {
    const franchiseId = 1; // TODO: Make this configurable
    initializeDashboard(franchiseId);
  }, [initializeDashboard]);

  // Handle tab change
  const handleTabChange = (value: string) => {
    setActiveTab(value);
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <DashboardHeader />

      <main className="flex-1 space-y-6 p-6">
        {error && (
          <div className="bg-destructive/15 text-destructive p-4 rounded-lg">
            <p className="font-medium">Error loading dashboard data</p>
            <p className="text-sm">{error}</p>
          </div>
        )}

        <KPICards
          totalSales={totalSales}
          averageOrderValue={averageOrderValue}
          totalItems={totalItems}
        />

        <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
          <TabsList>
            <TabsTrigger value="sales">Sales Overview</TabsTrigger>
            <TabsTrigger value="items">Top Items</TabsTrigger>
            <TabsTrigger value="comparison">Comparison</TabsTrigger>
          </TabsList>

          <TabsContent value="sales" className="space-y-4">
            <SalesQuantityChart />

            <div className="grid gap-4 md:grid-cols-2">
              <RevenueChart />
              <QuantityRevenueChart />
            </div>
          </TabsContent>

          <TabsContent value="items" className="space-y-4">
            {/* TODO: Implement top items chart */}
            <div className="h-[400px] flex items-center justify-center border-2 border-dashed border-gray-300 rounded-lg">
              <div className="text-center">
                <h3 className="text-lg font-medium text-gray-900">Top Selling Items</h3>
                <p className="text-gray-500">This feature is coming soon</p>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="comparison" className="space-y-4">
            <LocationComparisonChart />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
