import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import {
  MenuItemData,
  Modification,
  PromotionData,
  CategoryData,
  Location,
} from "../../interfaces";
import { RootState } from "../store";
import { supabase } from "@/app/supabase/supabase";
import { secureStorage, STORAGE_KEYS } from "@/app/utils/utils";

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
        .from("items")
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
      const { data, error } = await supabase.from("modifications").select("*");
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
  async (_, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase.from("category").select("*");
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
