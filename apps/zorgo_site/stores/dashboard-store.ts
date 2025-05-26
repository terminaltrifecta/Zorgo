import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { getLocations, getPerformanceTimeseries, type Location } from '@/utils/async-utils';
import { 
  getDateRange, 
  getInterval, 
  transformTimeseriesData, 
  type ChartDataPoint, 
  type PerformanceTimeseriesDataPoint 
} from '@/utils/utils';

// Main dashboard state interface
interface DashboardState {
  // UI State
  timeRange: string;
  selectedLocationId: number | null;
  comparisonLocationIds: number[];
  activeTab: string;
  
  // Data State
  locations: Location[];
  performanceData: ChartDataPoint[];
  locationData: Record<number, ChartDataPoint[]>;
  
  // Loading State
  isLoadingLocations: boolean;
  isLoadingPerformance: boolean;
  isLoadingComparison: boolean;
  
  // Error State
  error: string | null;
  
  // Initialization State
  isInitialized: boolean;
}

// Actions interface
interface DashboardActions {
  // UI Actions
  setTimeRange: (range: string) => void;
  setSelectedLocation: (id: number | null) => void;
  setComparisonLocations: (ids: number[]) => void;
  addComparisonLocation: (id: number) => void;
  removeComparisonLocation: (id: number) => void;
  setActiveTab: (tab: string) => void;
  
  // Data Actions
  setLocations: (locations: Location[]) => void;
  setPerformanceData: (data: ChartDataPoint[]) => void;
  setLocationData: (data: Record<number, ChartDataPoint[]>) => void;
  
  // Async Actions
  fetchLocations: (franchiseId: number) => Promise<void>;
  fetchPerformanceData: () => Promise<void>;
  fetchComparisonData: () => Promise<void>;
  initializeDashboard: (franchiseId: number) => Promise<void>;
  
  // Utility Actions
  clearError: () => void;
  reset: () => void;
}

type DashboardStore = DashboardState & DashboardActions;

// Initial state
const initialState: DashboardState = {
  // UI State
  timeRange: 'year',
  selectedLocationId: null,
  comparisonLocationIds: [],
  activeTab: 'sales',
  
  // Data State
  locations: [],
  performanceData: [],
  locationData: {},
  
  // Loading State
  isLoadingLocations: false,
  isLoadingPerformance: false,
  isLoadingComparison: false,
  
  // Error State
  error: null,
  
  // Initialization State
  isInitialized: false,
};

export const useDashboardStore = create<DashboardStore>()(
  devtools(
    immer((set, get) => ({
      ...initialState,
      
      // UI Actions
      setTimeRange: (range: string) => {
        set((state) => {
          state.timeRange = range;
        });
        // Only auto-refresh if initialized
        const state = get();
        if (state.isInitialized) {
          get().fetchPerformanceData();
          get().fetchComparisonData();
        }
      },
      
      setSelectedLocation: (id: number | null) => {
        set((state) => {
          state.selectedLocationId = id;
        });
        // Only auto-refresh if initialized
        const state = get();
        if (state.isInitialized) {
          get().fetchPerformanceData();
        }
      },
      
      setComparisonLocations: (ids: number[]) => {
        set((state) => {
          state.comparisonLocationIds = ids;
        });
        // Only auto-refresh if initialized
        const state = get();
        if (state.isInitialized) {
          get().fetchComparisonData();
        }
      },
      
      addComparisonLocation: (id: number) => {
        const { comparisonLocationIds } = get();
        if (!comparisonLocationIds.includes(id)) {
          get().setComparisonLocations([...comparisonLocationIds, id]);
        }
      },
      
      removeComparisonLocation: (id: number) => {
        const { comparisonLocationIds } = get();
        get().setComparisonLocations(comparisonLocationIds.filter(locationId => locationId !== id));
      },
      
      setActiveTab: (tab: string) => {
        set((state) => {
          state.activeTab = tab;
        });
      },
      
      // Data Actions
      setLocations: (locations: Location[]) => {
        set((state) => {
          state.locations = locations;
        });
      },
      
      setPerformanceData: (data: ChartDataPoint[]) => {
        set((state) => {
          state.performanceData = data;
        });
      },
      
      setLocationData: (data: Record<number, ChartDataPoint[]>) => {
        set((state) => {
          state.locationData = data;
        });
      },
      
      // Async Actions
      fetchLocations: async (franchiseId: number) => {
        set((state) => {
          state.isLoadingLocations = true;
          state.error = null;
        });
        
        try {
          const locations = await getLocations(franchiseId);
          if (locations) {
            get().setLocations(locations);
            
            // Set default comparison locations to first 3
            if (locations.length > 0 && get().comparisonLocationIds.length === 0) {
              const defaultLocationIds = locations.slice(0, 3).map(loc => loc.location_id);
              set((state) => {
                state.comparisonLocationIds = defaultLocationIds;
              });
            }
          }
        } catch (error) {
          set((state) => {
            state.error = error instanceof Error ? error.message : 'Failed to fetch locations';
          });
          console.error('Error fetching locations:', error);
        } finally {
          set((state) => {
            state.isLoadingLocations = false;
          });
        }
      },
      
      fetchPerformanceData: async () => {
        const { timeRange, selectedLocationId } = get();
        
        set((state) => {
          state.isLoadingPerformance = true;
          state.error = null;
        });
        
        try {
          const { startDate, endDate } = getDateRange(timeRange);
          const interval = getInterval(timeRange);
          const franchiseId = 1; // TODO: Make this configurable
          
          const data = await getPerformanceTimeseries(
            franchiseId,
            startDate,
            endDate,
            interval,
            selectedLocationId
          );
          
          if (data && data.length > 0) {
            const transformedData = transformTimeseriesData(data, timeRange);
            get().setPerformanceData(transformedData);
          } else {
            get().setPerformanceData([]);
          }
        } catch (error) {
          set((state) => {
            state.error = error instanceof Error ? error.message : 'Failed to fetch performance data';
          });
          console.error('Error fetching performance data:', error);
          get().setPerformanceData([]);
        } finally {
          set((state) => {
            state.isLoadingPerformance = false;
          });
        }
      },
      
      fetchComparisonData: async () => {
        const { timeRange, comparisonLocationIds } = get();
        
        if (comparisonLocationIds.length === 0) {
          set((state) => {
            state.locationData = {};
          });
          return;
        }
        
        set((state) => {
          state.isLoadingComparison = true;
          state.error = null;
        });
        
        try {
          const { startDate, endDate } = getDateRange(timeRange);
          const interval = getInterval(timeRange);
          const franchiseId = 1; // TODO: Make this configurable
          
          const locationDataPromises = comparisonLocationIds.map(async (locationId) => {
            const data = await getPerformanceTimeseries(
              franchiseId,
              startDate,
              endDate,
              interval,
              locationId
            );
            
            if (data && data.length > 0) {
              return {
                locationId,
                data: transformTimeseriesData(data, timeRange)
              };
            }
            return {
              locationId,
              data: []
            };
          });
          
          const results = await Promise.all(locationDataPromises);
          const locationData = results.reduce((acc, { locationId, data }) => {
            acc[locationId] = data;
            return acc;
          }, {} as Record<number, ChartDataPoint[]>);
          
          get().setLocationData(locationData);
        } catch (error) {
          set((state) => {
            state.error = error instanceof Error ? error.message : 'Failed to fetch comparison data';
          });
          console.error('Error fetching comparison data:', error);
          get().setLocationData({});
        } finally {
          set((state) => {
            state.isLoadingComparison = false;
          });
        }
      },
      
      initializeDashboard: async (franchiseId: number) => {
        set((state) => {
          state.isInitialized = false;
        });
        
        await get().fetchLocations(franchiseId);
        await Promise.all([
          get().fetchPerformanceData(),
          get().fetchComparisonData()
        ]);
        
        set((state) => {
          state.isInitialized = true;
        });
      },
      
      // Utility Actions
      clearError: () => {
        set((state) => {
          state.error = null;
        });
      },
      
      reset: () => {
        set((state) => {
          Object.assign(state, initialState);
        });
      },
    })),
    {
      name: 'dashboard-store',
    }
  )
); 