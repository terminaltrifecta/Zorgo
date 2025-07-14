import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import {
  MenuItemData,
  CategoryData,
  Location,
  ComponentData,
  PromotionData,
} from "../../interfaces";
import { RootState } from "../store";
import { supabase } from "../../supabase/supabase";
import { secureStorage, STORAGE_KEYS } from "@/app/utils/utils";
import {
  fetchCompleteMenuItems as fetchStagingMenuItems,
  fetchComponents as fetchStagingComponents,
} from "../../services/stagingMenuService";

interface RestaurantState {
  MenuItems: MenuItemData[];
  Categories: CategoryData[];
  Promotions: PromotionData[];
  AvailableLocations: Location[];
  SelectedLocation: Location | null;
  Components: ComponentData[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null | undefined;
}

const initialState: RestaurantState = {
  MenuItems: [],
  Categories: [],
  Promotions: [],
  AvailableLocations: [],
  SelectedLocation: null,
  Components: [],
  status: "idle",
  error: null,
};

// --- Async thunks for Staging Schema ---

export const fetchMenuItems = createAsyncThunk(
  "restaurant/fetchMenuItems",
  async (franchiseId: number, { rejectWithValue }) => {
    try {
      // Fetch complete menu items directly from staging schema
      const stagingMenuItems = await fetchStagingMenuItems(franchiseId);

      // Return staging data directly - no legacy conversion needed
      return stagingMenuItems as MenuItemData[];
    } catch (err: any) {
      console.error("Error fetching staging menu items:", err);
      return rejectWithValue(err.message);
    }
  }
);

export const fetchCategories = createAsyncThunk(
  "restaurant/fetchCategories",
  async (franchiseId: number, { rejectWithValue }) => {
    console.log(
      `\n📂 [fetchCategories] Starting category fetch for franchise ${franchiseId}`
    );
    const startTime = Date.now();

    try {
      console.log(`📋 [fetchCategories] Querying staging.categories...`);
      console.log(`   Parameters: { franchise_id: ${franchiseId} }`);

      const { data, error } = await supabase
        .schema("staging")
        .from("categories")
        .select("*")
        .eq("franchise_id", franchiseId);

      if (error) {
        console.error(`❌ [fetchCategories] Database query failed:`, error);
        throw error;
      }

      const endTime = Date.now();
      const duration = endTime - startTime;

      console.log(
        `✅ [fetchCategories] Categories fetched successfully in ${duration}ms:`
      );
      console.log(`   Count: ${data?.length || 0}`);

      if (data && data.length > 0) {
        console.log(
          `   Categories:`,
          data.map((cat) => ({
            id: cat.category_id,
            name: cat.name,
            franchise_id: cat.franchise_id,
          }))
        );
      } else {
        console.warn(
          `⚠️  [fetchCategories] No categories found for franchise ${franchiseId}`
        );
      }

      return data as CategoryData[];
    } catch (err: any) {
      const endTime = Date.now();
      const duration = endTime - startTime;

      console.error(`\n💥 [fetchCategories] FAILED after ${duration}ms`);
      console.error(`   Franchise ID: ${franchiseId}`);
      console.error(`   Error:`, err);

      return rejectWithValue(err.message);
    }
  }
);

export const fetchComponents = createAsyncThunk(
  "restaurant/fetchComponents",
  async (franchiseId: number, { rejectWithValue }) => {
    try {
      const components = await fetchStagingComponents(franchiseId);
      return components as ComponentData[];
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const fetchPromotions = createAsyncThunk(
  "restaurant/fetchPromotions",
  async (franchiseId: number, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("promotions")
        .select("*")
        .eq("franchise_id", franchiseId);
      if (error) throw error;
      return data as PromotionData[];
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const fetchLocations = createAsyncThunk(
  "restaurant/fetchLocations",
  async (userId: string, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("locations")
        .select("*")
        .eq("user_id", userId);
      if (error) throw error;
      return data as Location[];
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

// Secure storage for location
export const saveSelectedLocationSecurely = createAsyncThunk(
  "restaurant/saveSelectedLocationSecurely",
  async (location: Location, { rejectWithValue }) => {
    try {
      await secureStorage.setItem(STORAGE_KEYS.SELECTED_LOCATION, JSON.stringify(location));
      console.log("Location saved securely:", location.location_name);
      return location;
    } catch (err: any) {
      console.error("Error saving location securely:", err);
      return rejectWithValue(err.message);
    }
  }
);

export const loadSelectedLocationSecurely = createAsyncThunk(
  "restaurant/loadSelectedLocationSecurely",
  async (_, { rejectWithValue }) => {
    try {
      const locationData = await secureStorage.getItem(STORAGE_KEYS.SELECTED_LOCATION);
      if (locationData) {
        const location = JSON.parse(locationData) as Location;
        console.log("Location loaded securely:", location.location_name);
        return location;
      }
      return null;
    } catch (err: any) {
      console.error("Error loading location securely:", err);
      return rejectWithValue(err.message);
    }
  }
);

export const clearSelectedLocationSecurely = createAsyncThunk(
  "restaurant/clearSelectedLocationSecurely",
  async (_, { rejectWithValue }) => {
    try {
      await secureStorage.removeItem(STORAGE_KEYS.SELECTED_LOCATION);
      console.log("Location cleared securely");
      return null;
    } catch (err: any) {
      console.error("Error clearing location securely:", err);
      return rejectWithValue(err.message);
    }
  }
);

// Combined thunk to select and save location securely
export const selectAndSaveLocationSecurely = createAsyncThunk(
  "restaurant/selectAndSaveLocationSecurely",
  async (location: Location, { dispatch, rejectWithValue }) => {
    try {
      // Save to secure storage
      await dispatch(saveSelectedLocationSecurely(location)).unwrap();
      
      // Update Redux state
      dispatch(selectLocation(location));
      
      return location;
    } catch (err: any) {
      console.error("Error selecting and saving location securely:", err);
      return rejectWithValue(err.message);
    }
  }
);

const restaurantSlice = createSlice({
  name: "restaurant",
  initialState,
  reducers: {
    selectLocation: (state, action: PayloadAction<Location>) => {
      state.SelectedLocation = action.payload;
    },
    setSelectedLocation: (state, action: PayloadAction<Location | null>) => {
      state.SelectedLocation = action.payload;
    },
  },
  extraReducers: (builder) => {
    // MenuItems
    builder
      .addCase(fetchMenuItems.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(
        fetchMenuItems.fulfilled,
        (state, action: PayloadAction<MenuItemData[]>) => {
          state.status = "succeeded";
          state.MenuItems = action.payload;
        }
      )
      .addCase(fetchMenuItems.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      })

      // Categories
      .addCase(fetchCategories.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(
        fetchCategories.fulfilled,
        (state, action: PayloadAction<CategoryData[]>) => {
          state.status = "succeeded";
          state.Categories = action.payload;
        }
      )
      .addCase(fetchCategories.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      })

      // Components
      .addCase(fetchComponents.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(
        fetchComponents.fulfilled,
        (state, action: PayloadAction<ComponentData[]>) => {
          state.status = "succeeded";
          state.Components = action.payload;
        }
      )
      .addCase(fetchComponents.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      })

      // Promotions
      .addCase(fetchPromotions.fulfilled, (state, action) => {
        state.Promotions = action.payload;
      })

      // Locations
      .addCase(fetchLocations.fulfilled, (state, action) => {
        state.AvailableLocations = action.payload;
      })
      // Secure location storage
      .addCase(saveSelectedLocationSecurely.fulfilled, (state, action) => {
        state.SelectedLocation = action.payload;
      })
      .addCase(loadSelectedLocationSecurely.fulfilled, (state, action) => {
        if (action.payload) {
          state.SelectedLocation = action.payload;
        }
      })
      .addCase(clearSelectedLocationSecurely.fulfilled, (state) => {
        state.SelectedLocation = null;
      });
  },
});

export const { selectLocation, setSelectedLocation } = restaurantSlice.actions;
export default restaurantSlice.reducer;
