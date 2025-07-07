"use client";

// Copied from original dashboard page but without Sidebar wrapper and import.

import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { WelcomeBanner } from "@/components/dashboard/welcome-banner";
import { KPICards } from "@/components/dashboard/kpi-cards";
import { SalesQuantityChart } from "@/components/dashboard/sales-quantity-chart";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { QuantityRevenueChart } from "@/components/dashboard/quantity-revenue-chart";
import { LocationComparisonChart } from "@/components/dashboard/location-comparison-chart";
import useDashboardStore from "@/stores/dashboard-store";
import useGlobalDataStore from "@/stores/global-data-store";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";

export default function Dashboard() {
  const [mounted, setMounted] = useState(false);

  // Authentication guard
  const {
    isAuthenticated,
    isLoading: authLoading,
    user,
    franchiseInfo,
    isReady,
  } = useAuth(true);

  // Get data directly from store
  const performanceData = useDashboardStore((state) => state.performanceData);
  const activeTab = useDashboardStore((state) => state.activeTab);
  const error = useDashboardStore((state) => state.error);
  const setTab = useDashboardStore((state) => state.setTab);
  const init = useDashboardStore((state) => state.init);

  // Get global data loading state
  const { isInitialized: dataInitialized, isLoading: dataLoading } = useGlobalDataStore();

  // Calculate KPI data only after mounted
  const totalSales = mounted
    ? performanceData.reduce((sum, item) => sum + (item?.revenue || 0), 0)
    : 0;
  const totalItems = mounted
    ? performanceData.reduce((sum, item) => sum + (item?.quantity || 0), 0)
    : 0;
  const averageOrderValue =
    mounted && totalItems > 0
      ? Math.round((totalSales / totalItems) * 100) / 100
      : 0;

  // Initialize dashboard on mount with user's franchise, but only after global data is loaded
  useEffect(() => {
    if (isAuthenticated && franchiseInfo && dataInitialized) {
      setMounted(true);
      init(franchiseInfo.franchise_id, franchiseInfo.user_locations);
    }
  }, [init, isAuthenticated, franchiseInfo, dataInitialized]);

  // Handle tab change
  const handleTabChange = (value: string) => {
    setTab(value as "sales" | "items");
  };

  // Loading / auth guard handling with centralized data loading
  if (authLoading || !isReady) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">
            Initializing authentication...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  if (!franchiseInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">
            Loading franchise information...
          </p>
        </div>
      </div>
    );
  }

  // Show loading if centralized data is still loading
  if (dataLoading || !dataInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">
            Loading restaurant data...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <DashboardHeader mounted={mounted} />

      <main className="flex-1 space-y-6 p-6">
        <WelcomeBanner
          franchiseInfo={franchiseInfo}
          userName={user?.user_metadata?.full_name || user?.email}
        />

        {mounted && error && (
          <div className="bg-destructive/15 text-destructive p-4 rounded-lg">
            <p className="font-medium">Error loading dashboard data</p>
            <p className="text-sm">{error}</p>
          </div>
        )}

        {mounted ? (
          <KPICards
            totalSales={totalSales}
            averageOrderValue={averageOrderValue}
            totalItems={totalItems}
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-[120px] bg-muted animate-pulse rounded-lg"
              ></div>
            ))}
          </div>
        )}

        <Tabs
          value={mounted ? activeTab : "sales"}
          onValueChange={handleTabChange}
          className="space-y-4"
        >
          <TabsList>
            <TabsTrigger value="sales" disabled={!mounted}>
              Sales Overview
            </TabsTrigger>
            <TabsTrigger value="items" disabled={!mounted}>
              Top Items
            </TabsTrigger>
            <TabsTrigger value="comparison" disabled={!mounted}>
              Comparison
            </TabsTrigger>
          </TabsList>

          <TabsContent value="sales" className="space-y-4">
            <SalesQuantityChart mounted={mounted} />

            <div className="grid gap-4 md:grid-cols-2">
              <RevenueChart mounted={mounted} />
              <QuantityRevenueChart mounted={mounted} />
            </div>
          </TabsContent>

          <TabsContent value="items" className="space-y-4">
            {mounted ? (
              <div className="h-[400px] flex items-center justify-center border-2 border-dashed border-gray-300 rounded-lg">
                <div className="text-center">
                  <h3 className="text-lg font-medium text-gray-900">
                    Top Selling Items
                  </h3>
                  <p className="text-gray-500">This feature is coming soon</p>
                </div>
              </div>
            ) : (
              <div className="h-[400px] bg-muted animate-pulse rounded-lg"></div>
            )}
          </TabsContent>

          <TabsContent value="comparison" className="space-y-4">
            <LocationComparisonChart mounted={mounted} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
