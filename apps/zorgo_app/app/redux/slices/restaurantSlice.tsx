import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import {
  MenuItem,
  BaseItem,
  Category,
  Location,
  Component,
  Rule,
  RuleComponent,
} from "../../interfaces";
import { RootState } from "../store";
import { supabase } from "../../supabase/supabase";
import { secureStorage, STORAGE_KEYS } from "@/app/utils/utils";
import {
  fetchCompleteMenuItems as fetchStagingMenuItems,
  fetchComponents as fetchStagingComponents,
  StagingMenuItemComplete,
} from "../../services/stagingMenuService";

interface RestaurantState {
  BaseItems: BaseItem[];
  MenuItems: MenuItem[];
  Categories: Category[];
  AvailableLocations: Location[];
  SelectedLocation: Location | null;
  Components: Component[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null | undefined;
}

const initialState: RestaurantState = {
  BaseItems: [],
  MenuItems: [],
  Categories: [],
  AvailableLocations: [],
  SelectedLocation: null,
  Components: [],
  status: "idle",
  error: null,
};

// --- Async thunks for Staging Schema ---

export const fetchBaseItems = createAsyncThunk(
  "restaurant/fetchBaseItems",
  async (franchiseId: number, { rejectWithValue }) => {
    console.log(`🔍 [fetchBaseItems] Starting with franchiseId: ${franchiseId}`);
    
    // Add parameter validation to prevent undefined franchise_id
    if (franchiseId === undefined || franchiseId === null || isNaN(franchiseId)) {
      const errorMsg = `Invalid franchise_id provided: ${franchiseId}`;
      console.error(`❌ [fetchBaseItems] ${errorMsg}`);
      return rejectWithValue(errorMsg);
    }

    try {
      console.log(`🔍 [fetchBaseItems] Calling fetchStagingMenuItems...`);
      // Fetch complete menu items from staging schema
      const stagingMenuItems = await fetchStagingMenuItems(franchiseId);
      console.log(`🔍 [fetchBaseItems] Got ${stagingMenuItems.length} staging menu items`);

      // Transform to BaseItem interface (one per base_item_id)
      const baseItems: BaseItem[] = stagingMenuItems.map((stagingItem) => ({
        base_item_id: stagingItem.base_item_id,
        name: stagingItem.name,
        category_id: stagingItem.category_id,
        status_id: stagingItem.status_id,
      }));

      console.log(`🔍 [fetchBaseItems] Transformed to ${baseItems.length} BaseItems, returning to Redux`);
      console.log(`🔍 [fetchBaseItems] Sample BaseItems:`, baseItems.slice(0, 3));
      return baseItems;
    } catch (err: any) {
      console.error("❌ [fetchBaseItems] Error fetching staging base items:", err);
      return rejectWithValue(err.message);
    }
  }
);

export const fetchMenuItems = createAsyncThunk(
  "restaurant/fetchMenuItems",
  async (franchiseId: number, { rejectWithValue }) => {
    // Add parameter validation to prevent undefined franchise_id
    if (franchiseId === undefined || franchiseId === null || isNaN(franchiseId)) {
      const errorMsg = `Invalid franchise_id provided: ${franchiseId}`;
      console.error(`❌ [fetchMenuItems] ${errorMsg}`);
      return rejectWithValue(errorMsg);
    }

    try {
      // Fetch complete menu items directly from staging schema
      const stagingMenuItems = await fetchStagingMenuItems(franchiseId);

      // Transform staging data to interface format
      const transformedMenuItems: MenuItem[] = stagingMenuItems.flatMap((stagingItem) => 
        stagingItem.variants.map(variant => ({
          item_id: variant.item_id,
          base_item_id: stagingItem.base_item_id,
          name: variant.name,
          price: variant.price, // Already converted to dollars by staging service
          category_id: stagingItem.category_id,
          default_components: [], // Will be populated from components service
          rules: stagingItem.rules.map(rule => ({
            rule_id: rule.rule_id,
            group_name: rule.group_name,
            min_selection: rule.min_selection,
            max_selection: rule.max_selection,
            included_quantity: rule.included_quantity,
            components: rule.options.map(option => ({
              component_id: option.component_id,
              name: option.component.name,
              upcharge_price: (option.upcharge_price || 0) / 100 // Convert cents to dollars for consistency
            })) as RuleComponent[]
          })) as Rule[]
        }))
      );

      return transformedMenuItems;
    } catch (err: any) {
      console.error("Error fetching staging menu items:", err);
      return rejectWithValue(err.message);
    }
  }
);

// Helper function to get variants for a base item
export const getVariantsForBaseItem = createAsyncThunk(
  "restaurant/getVariantsForBaseItem",
  async ({ baseItemId, franchiseId }: { baseItemId: number; franchiseId: number }, { getState, rejectWithValue }) => {
    try {
      const state = getState() as RootState;
      
      // Check if we already have menu items loaded
      if (state.restaurant.MenuItems.length === 0) {
        // Fetch menu items first if not already loaded
        const stagingMenuItems = await fetchStagingMenuItems(franchiseId);
        
        // Transform staging data to interface format
        const transformedMenuItems: MenuItem[] = stagingMenuItems.flatMap((stagingItem) => 
          stagingItem.variants.map(variant => ({
            item_id: variant.item_id,
            base_item_id: stagingItem.base_item_id,
            name: variant.name,
            price: variant.price,
            category_id: stagingItem.category_id,
            default_components: [],
            rules: stagingItem.rules.map(rule => ({
              rule_id: rule.rule_id,
              group_name: rule.group_name,
              min_selection: rule.min_selection,
              max_selection: rule.max_selection,
              included_quantity: rule.included_quantity,
              components: rule.options.map(option => ({
                component_id: option.component_id,
                name: option.component.name,
                upcharge_price: (option.upcharge_price || 0) / 100
              })) as RuleComponent[]
            })) as Rule[]
          }))
        );
        
        // Return variants for the specific base item
        return transformedMenuItems.filter(item => item.base_item_id === baseItemId);
      } else {
        // Use already loaded menu items
        return state.restaurant.MenuItems.filter(item => item.base_item_id === baseItemId);
      }
    } catch (err: any) {
      console.error("Error getting variants for base item:", err);
      return rejectWithValue(err.message);
    }
  }
);

export const fetchCategories = createAsyncThunk(
  "restaurant/fetchCategories",
  async (franchiseId: number, { rejectWithValue }) => {
    // Add parameter validation to prevent undefined franchise_id
    if (franchiseId === undefined || franchiseId === null || isNaN(franchiseId)) {
      const errorMsg = `Invalid franchise_id provided: ${franchiseId}`;
      console.error(`❌ [fetchCategories] ${errorMsg}`);
      return rejectWithValue(errorMsg);
    }

    console.log(
      `\n📂 [fetchCategories] Starting category fetch for franchise ${franchiseId}`
    );
    const startTime = Date.now();

    try {
      console.log(`📋 [fetchCategories] Querying staging.categories...`);
      console.log(`   Parameters: { franchise_id: ${franchiseId} }`);

      const { data, error } = await supabase
        .schema("public")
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

      return data as Category[];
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
    // Add parameter validation to prevent undefined franchise_id
    if (franchiseId === undefined || franchiseId === null || isNaN(franchiseId)) {
      const errorMsg = `Invalid franchise_id provided: ${franchiseId}`;
      console.error(`❌ [fetchComponents] ${errorMsg}`);
      return rejectWithValue(errorMsg);
    }

    try {
      const components = await fetchStagingComponents(franchiseId);
      return components as Component[];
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
        .schema("public")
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
        .schema("public")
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
      console.log("Location saved securely:", location.name);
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
        console.log("Location loaded securely:", location.name);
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
    // BaseItems
    builder
      .addCase(fetchBaseItems.pending, (state) => {
        console.log(`🔍 [fetchBaseItems.pending] Setting status to loading`);
        state.status = "loading";
        state.error = null;
      })
      .addCase(
        fetchBaseItems.fulfilled,
        (state, action: PayloadAction<BaseItem[]>) => {
          console.log(`🔍 [fetchBaseItems.fulfilled] Got ${action.payload.length} BaseItems, updating Redux state`);
          console.log(`🔍 [fetchBaseItems.fulfilled] Sample items:`, action.payload.slice(0, 3));
          state.status = "succeeded";
          state.BaseItems = action.payload;
          console.log(`🔍 [fetchBaseItems.fulfilled] Redux state updated successfully`);
        }
      )
      .addCase(fetchBaseItems.rejected, (state, action) => {
        console.log(`🔍 [fetchBaseItems.rejected] Error:`, action.payload);
        state.status = "failed";
        state.error = action.payload as string;
      })
      
    // MenuItems
      .addCase(fetchMenuItems.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(
        fetchMenuItems.fulfilled,
        (state, action: PayloadAction<MenuItem[]>) => {
          state.status = "succeeded";
          state.MenuItems = action.payload;
        }
      )
      .addCase(fetchMenuItems.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      })
      
    // Get variants for base item
      .addCase(getVariantsForBaseItem.fulfilled, (state, action: PayloadAction<MenuItem[]>) => {
        // Update MenuItems with the variants if not already present
        action.payload.forEach(variant => {
          const exists = state.MenuItems.some(item => item.item_id === variant.item_id);
          if (!exists) {
            state.MenuItems.push(variant);
          }
        });
      })

      // Categories
      .addCase(fetchCategories.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(
        fetchCategories.fulfilled,
        (state, action: PayloadAction<Category[]>) => {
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
        (state, action: PayloadAction<Component[]>) => {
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
