import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import {
  MenuItemData,
  Modification,
  PromotionData,
  CategoryData,
  Location,
  ComponentData,
} from "../../interfaces";
import { RootState } from "../store";
import { supabase } from "@/app/supabase/supabase";
import {
  fetchCompleteMenuItems as fetchStagingMenuItems,
  fetchComponents as fetchStagingComponents,
} from "../../services/stagingMenuService";

interface RestaurantState {
  MenuItems: MenuItemData[];
  Modifications: Modification[];
  Categories: CategoryData[];
  Promotions: PromotionData[];
  AvailableLocations: Location[];
  SelectedLocation: Location | null;
  Components: ComponentData[]; // New components for staging
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null | undefined;
}

const initialState: RestaurantState = {
  MenuItems: [],
  Modifications: [],
  Categories: [],
  Promotions: [],
  AvailableLocations: [],
  SelectedLocation: null,
  Components: [],
  status: "idle",
  error: null,
};

// --- Async thunks for Supabase sync ---

// Dynamic franchise ID - will be set based on selected location
let CURRENT_FRANCHISE_ID: number | null = null;

const setCurrentFranchiseId = (franchiseId: number) => {
  CURRENT_FRANCHISE_ID = franchiseId;
};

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

export const createMenuItem = createAsyncThunk(
  "restaurant/createMenuItem",
  async (newItem: MenuItemData, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("items")
        .insert(newItem)
        .select()
        .single();
      if (error) throw error;
      return data as MenuItemData;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const updateMenuItem = createAsyncThunk(
  "restaurant/updateMenuItem",
  async (
    { id, changes }: { id: number; changes: MenuItemData },
    { rejectWithValue }
  ) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("items")
        .update(changes)
        .eq("item_id", id)
        .select()
        .single();
      if (error) throw error;
      return data as MenuItemData;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const deleteMenuItem = createAsyncThunk(
  "restaurant/deleteMenuItem",
  async (itemId: number, { rejectWithValue }) => {
    try {
      const { error } = await supabase
        .schema("staging")
        .from("items")
        .delete()
        .eq("item_id", itemId);
      if (error) throw error;
      return itemId;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

// Modifications
export const fetchModifications = createAsyncThunk(
  "restaurant/fetchModifications",
  async (_, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("modifications")
        .select("*");
      // Optionally, filter modifications by KIOSK_FRANCHISE_ID if modifications are franchise-specific
      // This depends on your database schema for modifications.
      // Example: .eq("franchise_id", KIOSK_FRANCHISE_ID)
      if (error) throw error;
      return data as Modification[];
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const fetchComponents = createAsyncThunk(
  "restaurant/fetchComponents",
  async (franchiseId: number, { rejectWithValue }) => {
    try {
      // Fetch components directly from staging schema
      const components = await fetchStagingComponents(franchiseId);
      return components;
    } catch (err: any) {
      console.error("Error fetching staging components:", err);
      return rejectWithValue(err.message);
    }
  }
);

export const createModification = createAsyncThunk(
  "restaurant/createModification",
  async (newMod: Modification, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("modifications")
        .insert(newMod)
        .select()
        .single();
      if (error) throw error;
      return data as Modification;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const updateModification = createAsyncThunk(
  "restaurant/updateModification",
  async (
    { id, changes }: { id: number; changes: Partial<Modification> },
    { rejectWithValue }
  ) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("modifications")
        .update(changes)
        .eq("modification_id", id)
        .select()
        .single();
      if (error) throw error;
      console.log(data);
      return data as Modification;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const deleteModification = createAsyncThunk(
  "restaurant/deleteModification",
  async (modId: number, { rejectWithValue }) => {
    try {
      const { error } = await supabase
        .schema("staging")
        .from("modifications")
        .delete()
        .eq("modification_id", modId);
      if (error) throw error;
      return modId;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

// Categories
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
      console.log(`   Schema: staging`);
      console.log(`   Table: categories`);

      const { data, error } = await supabase
        .schema("staging")
        .from("categories")
        .select("*")
        .eq("franchise_id", franchiseId);

      if (error) {
        console.error(`❌ [fetchCategories] Database query failed:`, error);
        console.error(`   Error code: ${error.code}`);
        console.error(`   Error message: ${error.message}`);
        console.error(`   Error details: ${error.details}`);
        console.error(`   Error hint: ${error.hint}`);
        throw error;
      }

      const endTime = Date.now();
      const duration = endTime - startTime;

      console.log(
        `✅ [fetchCategories] Categories fetched successfully in ${duration}ms:`
      );
      console.log(`   Count: ${data?.length || 0}`);
      console.log(`   Raw data:`, data);

      if (data && data.length > 0) {
        console.log(
          `   Categories summary:`,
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
        console.warn(`   This could indicate:`);
        console.warn(
          `   - No categories exist in staging.categories for franchise_id=${franchiseId}`
        );
        console.warn(`   - Database permissions issue`);
        console.warn(`   - Wrong table/schema being queried`);
      }

      return data as CategoryData[];
    } catch (err: any) {
      const endTime = Date.now();
      const duration = endTime - startTime;

      console.error(`\n💥 [fetchCategories] FAILED after ${duration}ms`);
      console.error(`   Franchise ID: ${franchiseId}`);
      console.error(`   Error details:`, {
        message: err.message,
        code: err.code,
        details: err.details,
        hint: err.hint,
        stack: err.stack,
      });

      return rejectWithValue(err.message);
    }
  }
);

export const createCategory = createAsyncThunk(
  "restaurant/createCategory",
  async (newCat: CategoryData, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("category")
        .insert(newCat)
        .select()
        .single();
      if (error) throw error;
      return data as CategoryData;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const deleteCategory = createAsyncThunk(
  "restaurant/deleteCategory",
  async (catId: number, { rejectWithValue }) => {
    try {
      const { error } = await supabase
        .schema("staging")
        .from("category")
        .delete()
        .eq("category_id", catId);
      if (error) throw error;
      return catId;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

// Promotions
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

export const createPromotion = createAsyncThunk(
  "restaurant/createPromotion",
  async (newPromo: PromotionData, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("promotions")
        .insert(newPromo)
        .select()
        .single();
      if (error) throw error;
      return data as PromotionData;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const updatePromotion = createAsyncThunk(
  "restaurant/updatePromotion",
  async (
    { id, changes }: { id: number; changes: Partial<PromotionData> },
    { rejectWithValue }
  ) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("promotions")
        .update(changes)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as PromotionData;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const deletePromotion = createAsyncThunk(
  "restaurant/deletePromotion",
  async (promoId: number, { rejectWithValue }) => {
    try {
      const { error } = await supabase
        .schema("staging")
        .from("promotions")
        .delete()
        .eq("id", promoId);
      if (error) throw error;
      return promoId;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

// Locations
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
      .addCase(createMenuItem.fulfilled, (state, action) => {
        state.MenuItems.push(action.payload);
      })
      .addCase(updateMenuItem.fulfilled, (state, action) => {
        const idx = state.MenuItems.findIndex(
          (i: any) => i.base_item_id === action.payload.base_item_id
        );
        if (idx !== -1) state.MenuItems[idx] = action.payload;
      })
      .addCase(deleteMenuItem.fulfilled, (state, action) => {
        state.MenuItems = state.MenuItems.filter(
          (i: any) => i.base_item_id !== action.payload
        );
      })
      // Modifications
      .addCase(fetchModifications.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(
        fetchModifications.fulfilled,
        (state, action: PayloadAction<Modification[]>) => {
          state.status = "succeeded";
          state.Modifications = action.payload;
        }
      )
      .addCase(fetchModifications.rejected, (state, action) => {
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
      .addCase(createModification.fulfilled, (state, action) => {
        state.Modifications.push(action.payload);
      })
      .addCase(updateModification.fulfilled, (state, action) => {
        const idx = state.Modifications.findIndex(
          (m: any) => m.modification_id === action.payload.modification_id
        );
        if (idx !== -1) state.Modifications[idx] = action.payload;
      })
      .addCase(deleteModification.fulfilled, (state, action) => {
        state.Modifications = state.Modifications.filter(
          (m: any) => m.modification_id !== action.payload
        );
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
      .addCase(createCategory.fulfilled, (state, action) => {
        state.Categories.push(action.payload);
      })
      .addCase(deleteCategory.fulfilled, (state, action) => {
        state.Categories = state.Categories.filter(
          (c: any) => c.category_id !== action.payload
        );
      })
      // Promotions
      .addCase(fetchPromotions.fulfilled, (state, action) => {
        state.Promotions = action.payload;
      })
      .addCase(createPromotion.fulfilled, (state, action) => {
        state.Promotions.push(action.payload);
      })
      .addCase(updatePromotion.fulfilled, (state, action) => {
        const idx = state.Promotions.findIndex(
          (p: any) => p.promotion_id === action.payload.id
        );
        if (idx !== -1) state.Promotions[idx] = action.payload;
      })
      .addCase(deletePromotion.fulfilled, (state, action) => {
        state.Promotions = state.Promotions.filter(
          (p: any) => p.promotion_id !== action.payload
        );
      })
      // Locations
      .addCase(fetchLocations.fulfilled, (state, action) => {
        state.AvailableLocations = action.payload;
      });
  },
});

export const { selectLocation } = restaurantSlice.actions;
export { setCurrentFranchiseId };
export default restaurantSlice.reducer;
