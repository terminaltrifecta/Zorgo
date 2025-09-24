import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { RestaurantData } from '../types/kiosk';

interface RestaurantState {
  restaurantData: RestaurantData | null;
  isLoading: boolean;
  lastUpdated: Date | null;
}

interface RestaurantActions {
  setRestaurantData: (data: RestaurantData) => void;
  setLoading: (loading: boolean) => void;
  clearRestaurantData: () => void;
  getRestaurantData: () => RestaurantData | null;
}

type RestaurantStore = RestaurantState & RestaurantActions;

const initialState: RestaurantState = {
  restaurantData: null,
  isLoading: false,
  lastUpdated: null,
};

export const useRestaurantStore = create<RestaurantStore>()(
  devtools(
    (set, get) => ({
      ...initialState,

      setRestaurantData: (data: RestaurantData) => {
        set(
          {
            restaurantData: data,
            isLoading: false,
            lastUpdated: new Date(),
          },
          false,
          'setRestaurantData'
        );
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading }, false, 'setLoading');
      },

      clearRestaurantData: () => {
        set(initialState, false, 'clearRestaurantData');
      },

      getRestaurantData: () => {
        return get().restaurantData;
      },
    }),
    { name: 'restaurant-store' }
  )
);