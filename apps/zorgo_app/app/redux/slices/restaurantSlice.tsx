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

const restaurantSlice = createSlice({
  name: "restaurant",
  initialState,
  reducers: {
    selectLocation: (state, action: PayloadAction<Location>) => {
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
      });
  },
});

export const { selectLocation } = restaurantSlice.actions;
export default restaurantSlice.reducer;
