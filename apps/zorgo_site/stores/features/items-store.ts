import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

// Types for top items feature
interface TopItem {
  item_id: number;
  item_name: string;
  total_quantity: number;
  total_revenue: number;
  average_price: number;
}

interface ItemsState {
  // Data State
  topItems: TopItem[];
  selectedTimeRange: string;
  selectedLocationId: number | null;
  
  // Loading State
  isLoadingItems: boolean;
  
  // Error State
  error: string | null;
}

interface ItemsActions {
  // Data Actions
  setTopItems: (items: TopItem[]) => void;
  setSelectedTimeRange: (range: string) => void;
  setSelectedLocationId: (id: number | null) => void;
  
  // Async Actions
  fetchTopItems: () => Promise<void>;
  
  // Utility Actions
  clearError: () => void;
  reset: () => void;
}

type ItemsStore = ItemsState & ItemsActions;

// Initial state
const initialState: ItemsState = {
  topItems: [],
  selectedTimeRange: 'month',
  selectedLocationId: null,
  isLoadingItems: false,
  error: null,
};

export const useItemsStore = create<ItemsStore>()(
  devtools(
    immer((set, get) => ({
      ...initialState,
      
      // Data Actions
      setTopItems: (items: TopItem[]) => {
        set((state) => {
          state.topItems = items;
        });
      },
      
      setSelectedTimeRange: (range: string) => {
        set((state) => {
          state.selectedTimeRange = range;
        });
        // Auto-refresh when time range changes
        get().fetchTopItems();
      },
      
      setSelectedLocationId: (id: number | null) => {
        set((state) => {
          state.selectedLocationId = id;
        });
        // Auto-refresh when location changes
        get().fetchTopItems();
      },
      
      // Async Actions
      fetchTopItems: async () => {
        const { selectedTimeRange, selectedLocationId } = get();
        
        set((state) => {
          state.isLoadingItems = true;
          state.error = null;
        });
        
        try {
          // TODO: Implement actual API call
          // const items = await getTopItems(selectedTimeRange, selectedLocationId);
          
          // Mock data for now
          const mockItems: TopItem[] = [
            {
              item_id: 1,
              item_name: "Chicken Tacos",
              total_quantity: 150,
              total_revenue: 1200,
              average_price: 8.00
            },
            {
              item_id: 2,
              item_name: "Beef Burrito",
              total_quantity: 120,
              total_revenue: 1440,
              average_price: 12.00
            },
            {
              item_id: 3,
              item_name: "Guacamole",
              total_quantity: 200,
              total_revenue: 800,
              average_price: 4.00
            }
          ];
          
          get().setTopItems(mockItems);
        } catch (error) {
          set((state) => {
            state.error = error instanceof Error ? error.message : 'Failed to fetch top items';
          });
          console.error('Error fetching top items:', error);
        } finally {
          set((state) => {
            state.isLoadingItems = false;
          });
        }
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
      name: 'items-store',
    }
  )
);

// Selectors for the items feature
export const useTopItemsData = () => useItemsStore(state => ({
  topItems: state.topItems,
  selectedTimeRange: state.selectedTimeRange,
  selectedLocationId: state.selectedLocationId,
  isLoading: state.isLoadingItems,
  error: state.error,
  hasData: state.topItems.length > 0
}));

export const useItemsActions = () => useItemsStore(state => ({
  setSelectedTimeRange: state.setSelectedTimeRange,
  setSelectedLocationId: state.setSelectedLocationId,
  fetchTopItems: state.fetchTopItems,
  clearError: state.clearError,
  reset: state.reset
})); 