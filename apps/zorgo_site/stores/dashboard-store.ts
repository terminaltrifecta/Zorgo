import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { 
  getLocations, 
  getPerformanceTimeseries, 
  type Location 
} from '@/utils/async-utils';
import { 
  getDateRange, 
  getInterval, 
  transformTimeseriesData, 
  type ChartDataPoint 
} from '@/utils/utils';

type DashboardStore = {
  // State
  franchiseId: number;
  timeRange: string;
  selectedLocationId: number | null;
  comparisonLocationIds: number[];
  activeTab: 'sales' | 'items';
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
  
  // Actions
  init: (franchiseId: number) => Promise<void>;
  setTimeRange: (timeRange: string) => void;
  setLocation: (selectedLocationId: number | null) => void;
  setTab: (activeTab: 'sales' | 'items') => void;
  addComparison: (id: number) => void;
  removeComparison: (id: number) => void;
  refresh: () => Promise<void>;
  fetchItems: () => Promise<void>;
  clearError: () => void;
};

const useDashboardStore = create<DashboardStore>()(
  devtools(
    (set, get) => ({
      // Initial state
      franchiseId: 0,
      timeRange: 'year',
      selectedLocationId: null,
      comparisonLocationIds: [],
      activeTab: 'sales',
      locations: [],
      performanceData: [],
      locationData: {},
      topItems: [],
      loading: false,
      error: null,
      
      // Initialize dashboard
      init: async (franchiseId) => {
        set({ franchiseId, loading: true, error: null });
        
        try {
          // Fetch locations first
          const locations = await getLocations(franchiseId);
          
          const defaultComparisons = locations?.slice(0, 3).map(l => l.location_id);
          
          set({ 
            locations: locations || [],
            comparisonLocationIds: defaultComparisons || []
          });
          
          // Then fetch all data
          await get().refresh();
        } catch (error) {
          set({ error: error instanceof Error ? error.message : 'Failed to initialize' });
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
        if (activeTab === 'items') get().fetchItems();
      },
      
      addComparison: (id) => {

        const comparisonLocationIds = get().comparisonLocationIds;
        
        if (!comparisonLocationIds.includes(id)) {
          set({ comparisonLocationIds: [...comparisonLocationIds, id] });
          get().refresh();
        }
      },
      
      removeComparison: (id) => {
        const comparisonLocationIds = get().comparisonLocationIds;
        set({ comparisonLocationIds: comparisonLocationIds.filter((lid: number) => lid !== id) });
        get().refresh();
      },
      
      // Refresh all relevant data
      refresh: async () => {
        const franchiseId = get().franchiseId;
        const timeRange = get().timeRange;
        const selectedLocationId = get().selectedLocationId;
        const comparisonLocationIds = get().comparisonLocationIds;
        const activeTab = get().activeTab;
        
        if (!franchiseId) return;
        
        set({ loading: true, error: null });
        
        try {
          const { startDate, endDate } = getDateRange(timeRange);
          const interval = getInterval(timeRange);
          
          // Fetch performance data
          const perfData = await getPerformanceTimeseries(
            franchiseId, startDate, endDate, interval, selectedLocationId
          );
          
          // Fetch comparison data for all locations
          const locationPromises = comparisonLocationIds.map(async (locationId) => {
            const data = await getPerformanceTimeseries(
              franchiseId, startDate, endDate, interval, locationId
            );
            return { locationId, data: data ? transformTimeseriesData(data, timeRange) : [] };
          });
          
          const locationResults = await Promise.all(locationPromises);
          const locationData = Object.fromEntries(
              locationResults.map(({ locationId, data }) => [locationId, data])
          );
          
          set({
            performanceData: perfData ? transformTimeseriesData(perfData, timeRange) : [],
            locationData
          });
          
          // Fetch items if on items tab
          if (activeTab === 'items') {
            await get().fetchItems();
          }
          
        } catch (error) {
          set({ error: error instanceof Error ? error.message : 'Failed to refresh data' });
        } finally {
          set({ loading: false });
        }
      },
      
      // Fetch top items (separate since it's tab-specific)
      fetchItems: async () => {
        // Mock data for now - replace with actual API call
        const mockItems = [
          { item_id: 1, item_name: "Chicken Tacos", total_quantity: 150, total_revenue: 1200, average_price: 8.00 },
          { item_id: 2, item_name: "Beef Burrito", total_quantity: 120, total_revenue: 1440, average_price: 12.00 },
          { item_id: 3, item_name: "Guacamole", total_quantity: 200, total_revenue: 800, average_price: 4.00 }
        ];
        
        set({ topItems: mockItems });
      },
      
      clearError: () => set({ error: null })
    }),
    { name: 'dashboard' }
  )
);

export default useDashboardStore;