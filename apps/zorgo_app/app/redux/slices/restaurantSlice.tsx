import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import {
  MenuItemData,
  Modification,
  PromotionData,
  CategoryData,
  Location,
} from "../../interfaces";
import { RootState } from "../store";
import { supabase } from "../../supabase/supabase";

interface RestaurantState {
  MenuItems: MenuItemData[];
  Modifications: Modification[];
  Categories: CategoryData[];
  Promotions: PromotionData[];
  AvailableLocations: Location[];
  SelectedLocation: Location | null;
}

const initialState: RestaurantState = {
  MenuItems: [],
  Modifications: [],
  Categories: [],
  Promotions: [],
  AvailableLocations: [],
  SelectedLocation: null,
};

// --- Async thunks for Supabase sync ---
export const fetchMenuItems = createAsyncThunk(
  "restaurant/fetchMenuItems",
  async (_, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const franchise_id = state.restaurant.SelectedLocation?.franchise_id;
      const { data, error } = await supabase
        .schema("staging")
        .from("menu_items")
        .select("*")
        .eq("franchise_id", franchise_id);
      if (error) throw error;
      return data as MenuItemData[];
    } catch (err: any) {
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
        .from("menu_items")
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
        .from("menu_items")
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
        .from("menu_items")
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
        .from("menu_modifications")
        .select("*");
      if (error) throw error;
      return data as Modification[];
    } catch (err: any) {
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
        .from("menu_modifications")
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
        .from("menu_modifications")
        .update(changes)
        .eq("modification_id", id)
        .select()
        .single();
      if (error) throw error;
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
        .from("menu_modifications")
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
  async (_, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("_category_item")
        .select("*");
      if (error) throw error;
      return data as CategoryData[];
    } catch (err: any) {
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
        .from("_category_item")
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
        .from("_category_item")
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
      console.log("App: Attempting to fetch locations for user:", userId);
      const { data, error } = await supabase
        .schema("public")
        .from("locations")
        .select("*")
        .eq("user_id", userId);

      if (error) {
        console.error("App: Error fetching locations:", error.message);
        throw error;
      }

      console.log("App: Successfully fetched locations:", data?.length || 0);
      return data as Location[];
    } catch (err: any) {
      console.error("App: Exception while fetching locations:", err.message);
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
      .addCase(fetchMenuItems.fulfilled, (state, action) => {
        state.MenuItems = action.payload;
      })
      .addCase(createMenuItem.fulfilled, (state, action) => {
        state.MenuItems.push(action.payload);
      })
      .addCase(updateMenuItem.fulfilled, (state, action) => {
        const idx = state.MenuItems.findIndex(
          (i: any) => i.item_id === action.payload.item_id
        );
        if (idx !== -1) state.MenuItems[idx] = action.payload;
      })
      .addCase(deleteMenuItem.fulfilled, (state, action) => {
        state.MenuItems = state.MenuItems.filter(
          (i: any) => i.item_id !== action.payload
        );
      })
      // Modifications
      .addCase(fetchModifications.fulfilled, (state, action) => {
        state.Modifications = action.payload;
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
      .addCase(fetchCategories.fulfilled, (state, action) => {
        state.Categories = action.payload;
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
      .addCase(fetchLocations.pending, (state) => {
        // Optionally add loading state if needed
      })
      .addCase(fetchLocations.fulfilled, (state, action) => {
        state.AvailableLocations = action.payload;
      })
      .addCase(fetchLocations.rejected, (state, action) => {
        console.error("Failed to fetch locations:", action.error.message);
        state.AvailableLocations = [];
      });
  },
});

export const { selectLocation } = restaurantSlice.actions;
export default restaurantSlice.reducer;
