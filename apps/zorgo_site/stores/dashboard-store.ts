import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { getPerformanceTimeseries, type Location } from "@/utils/async-utils";
import {
  getDateRange,
  getInterval,
  transformTimeseriesData,
  type ChartDataPoint,
} from "@/utils/utils";

type DashboardStore = {
  // State
  franchiseId: number;
  timeRange: string;
  selectedLocationId: number | null;
  comparisonLocationIds: number[];
  activeTab: "sales" | "items";
  locations: Location[];
  performanceData: ChartDataPoint[];
  locationData: Record<number, ChartDataPoint[]>;
  topItems: {
    item_id: number;
    item_name: string;
    total_quantity: number;
    total_revenue: number;
    average_price: number;
  }[];
  loading: boolean;
  error: string | null;
  sidebarTab: string;

  // Actions
  init: (franchiseId: number, userLocations: Location[]) => Promise<void>;
  setTimeRange: (timeRange: string) => void;
  setLocation: (selectedLocationId: number | null) => void;
  setTab: (activeTab: "sales" | "items") => void;
  addComparison: (id: number) => void;
  removeComparison: (id: number) => void;
  refresh: () => Promise<void>;
  fetchItems: () => Promise<void>;
  clearError: () => void;
  setSidebarTab: (tab: string) => void;
};

const useDashboardStore = create<DashboardStore>()(
  devtools(
    (set, get) => ({
      // Initial state
      franchiseId: 0,
      timeRange: "year",
      selectedLocationId: null,
      comparisonLocationIds: [],
      activeTab: "sales",
      locations: [],
      performanceData: [],
      locationData: {},
      topItems: [],
      loading: false,
      error: null,
      sidebarTab: "dashboard",

      // Initialize dashboard with user-specific locations
      init: async (franchiseId, userLocations) => {
        set({ franchiseId, loading: true, error: null });

        try {
          // Use only the user's assigned locations
          const defaultComparisons = userLocations
            .slice(0, 3)
            .map((l) => l.location_id);

          set({
            locations: userLocations,
            comparisonLocationIds: defaultComparisons,
          });

          // Then fetch all data
          await get().refresh();
        } catch (error) {
          set({
            error:
              error instanceof Error ? error.message : "Failed to initialize",
          });
        } finally {
          set({ loading: false });
        }
      },

      // Simple setters that auto-refresh
      setTimeRange: (timeRange) => {
        set({ timeRange });
        get().refresh();
      },

      setLocation: (selectedLocationId) => {
        set({ selectedLocationId });
        get().refresh();
      },

      setTab: (activeTab) => {
        set({ activeTab });
        if (activeTab === "items") get().fetchItems();
      },

      addComparison: (id) => {
        const comparisonLocationIds = get().comparisonLocationIds;
        const userLocations = get().locations;

        // Only allow adding locations that the user has access to
        const hasAccess = userLocations.some((loc) => loc.location_id === id);
        if (!hasAccess) {
          console.warn("User does not have access to location:", id);
          return;
        }

        if (!comparisonLocationIds.includes(id)) {
          set({ comparisonLocationIds: [...comparisonLocationIds, id] });
          get().refresh();
        }
      },

      removeComparison: (id) => {
        const comparisonLocationIds = get().comparisonLocationIds;
        set({
          comparisonLocationIds: comparisonLocationIds.filter(
            (lid: number) => lid !== id
          ),
        });
        get().refresh();
      },

      // Refresh all relevant data
      refresh: async () => {
        const franchiseId = get().franchiseId;
        const timeRange = get().timeRange;
        const selectedLocationId = get().selectedLocationId;
        const comparisonLocationIds = get().comparisonLocationIds;
        const activeTab = get().activeTab;
        const userLocations = get().locations;

        if (!franchiseId) return;

        // Validate that selectedLocationId is accessible to user
        if (
          selectedLocationId &&
          !userLocations.some((loc) => loc.location_id === selectedLocationId)
        ) {
          console.warn(
            "User does not have access to selected location:",
            selectedLocationId
          );
          set({ selectedLocationId: null });
          return;
        }

        set({ loading: true, error: null });

        try {
          const { startDate, endDate } = getDateRange(timeRange);
          const interval = getInterval(timeRange);

          // Fetch performance data - only for selected location if specified
          const perfData = await getPerformanceTimeseries(
            franchiseId,
            startDate,
            endDate,
            interval,
            selectedLocationId
          );

          // Fetch comparison data - only for user's accessible locations
          const validComparisonIds = comparisonLocationIds.filter((id) =>
            userLocations.some((loc) => loc.location_id === id)
          );

          const locationPromises = validComparisonIds.map(
            async (locationId) => {
              const data = await getPerformanceTimeseries(
                franchiseId,
                startDate,
                endDate,
                interval,
                locationId
              );
              return {
                locationId,
                data: data ? transformTimeseriesData(data, timeRange) : [],
              };
            }
          );

          const locationResults = await Promise.all(locationPromises);
          const locationData = Object.fromEntries(
            locationResults.map(({ locationId, data }) => [locationId, data])
          );

          set({
            performanceData: perfData
              ? transformTimeseriesData(perfData, timeRange)
              : [],
            locationData,
          });

          // Fetch items if on items tab
          if (activeTab === "items") {
            await get().fetchItems();
          }
        } catch (error) {
          set({
            error:
              error instanceof Error ? error.message : "Failed to refresh data",
          });
        } finally {
          set({ loading: false });
        }
      },

      // Fetch top items (separate since it's tab-specific)
      fetchItems: async () => {
        // Mock data for now - replace with actual API call
        const mockItems = [
          {
            item_id: 1,
            item_name: "Chicken Tacos",
            total_quantity: 150,
            total_revenue: 1200,
            average_price: 8.0,
          },
          {
            item_id: 2,
            item_name: "Beef Burrito",
            total_quantity: 120,
            total_revenue: 1440,
            average_price: 12.0,
          },
          {
            item_id: 3,
            item_name: "Guacamole",
            total_quantity: 200,
            total_revenue: 800,
            average_price: 4.0,
          },
        ];

        set({ topItems: mockItems });
      },

      clearError: () => set({ error: null }),

      setSidebarTab: (tab) => set({ sidebarTab: tab }),
    }),
    { name: "dashboard" }
  )
);

export default useDashboardStore;
