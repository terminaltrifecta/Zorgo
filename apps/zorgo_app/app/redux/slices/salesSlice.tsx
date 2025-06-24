import {
  createSlice,
  PayloadAction,
  createAsyncThunk,
  createSelector,
} from "@reduxjs/toolkit";
import { fetchOrderObjects, fetchSingleOrder } from "@/app/utils/asyncUtils";
import { RealtimeChannel } from "@supabase/supabase-js";
import { RootState, store } from "../store";
import { supabase } from "@/app/supabase/supabase";
import {
  OrderedItem,
  Order,
  MenuItemData,
  Modification,
} from "../../interfaces";

// New interface for item being customized
interface ItemCustomization {
  menuItem: MenuItemData;
  quantity: number;
  comments: string;
  selectedModIds: number[];
  mode: "add" | "edit";
  editingOrderedItemId?: number;
}

interface SalesState {
  workingOrder: WorkingOrder;
  orderPaid: boolean;
  orderTotal: number;
  // New state for item customization
  itemCustomization: ItemCustomization | null;
}

export interface WorkingOrder {
  items: OrderedItem[];
  name: string;
  phone: string;
}

// Function to create a fresh empty order
function createEmptyOrder() {
  return {
    items: [],
    name: "",
    phone: "",
  };
}

const initialState: SalesState = {
  workingOrder: createEmptyOrder(),
  orderPaid: false,
  orderTotal: 0,
  itemCustomization: null,
};

// Selector for calculating customization total price
export const selectCustomizationTotal = createSelector(
  [
    (state: RootState) => state.sales.itemCustomization,
    (state: RootState) => state.restaurant.Modifications,
  ],
  (customization, modifications) => {
    if (!customization) return 0;

    const modPrice = customization.selectedModIds.reduce((sum, modId) => {
      const mod = modifications.find((m) => m.modification_id === modId);
      return sum + (mod?.price! / 100 || 0); // Convert from cents to dollars
    }, 0);

    return (customization.menuItem.price + modPrice) * customization.quantity;
  }
);

//this can be used for rewards n shit
export const getCustomerData = createAsyncThunk(
  "sales/getCustomerData",
  async (customerId: number, { dispatch, rejectWithValue, getState }) => {
    try {
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .eq("customer_id", customerId)
        .single();

      if (error) throw new Error(error.message);

      return data;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

const salesSlice = createSlice({
  name: "sales",
  initialState,
  reducers: {
    // NEW: Item customization reducers ======
    startItemCustomization: (
      state,
      action: PayloadAction<{
        menuItem: MenuItemData;
        mode: "add" | "edit";
        existingOrderedItem?: OrderedItem;
      }>
    ) => {
      const { menuItem, mode, existingOrderedItem } = action.payload;

      if (mode === "edit" && existingOrderedItem) {
        state.itemCustomization = {
          menuItem,
          quantity: existingOrderedItem.quantity,
          comments: existingOrderedItem.comments || "",
          selectedModIds:
            existingOrderedItem.modifications?.map(
              (mod) => mod.modification_id
            ) || [],
          mode,
          editingOrderedItemId: existingOrderedItem.ordered_item_id,
        };
      } else {
        state.itemCustomization = {
          menuItem,
          quantity: 1,
          comments: "",
          selectedModIds: [],
          mode,
        };
      }
    },

    clearItemCustomization: (state) => {
      state.itemCustomization = null;
    },

    setCustomizationQuantity: (state, action: PayloadAction<number>) => {
      if (state.itemCustomization) {
        state.itemCustomization.quantity = Math.max(1, action.payload);
      }
    },

    incrementCustomizationQuantity: (state) => {
      if (state.itemCustomization) {
        state.itemCustomization.quantity += 1;
      }
    },

    decrementCustomizationQuantity: (state) => {
      if (state.itemCustomization && state.itemCustomization.quantity > 1) {
        state.itemCustomization.quantity -= 1;
      }
    },

    setCustomizationComments: (state, action: PayloadAction<string>) => {
      if (state.itemCustomization) {
        state.itemCustomization.comments = action.payload;
      }
    },

    toggleCustomizationMod: (state, action: PayloadAction<number>) => {
      if (!state.itemCustomization) return;

      const modId = action.payload;
      const selectedMods = state.itemCustomization.selectedModIds;

      if (selectedMods.includes(modId)) {
        state.itemCustomization.selectedModIds = selectedMods.filter(
          (id) => id !== modId
        );
      } else {
        state.itemCustomization.selectedModIds.push(modId);
      }
    },

    saveItemCustomization: (
      state,
      action: PayloadAction<{ modifications: Modification[] }>
    ) => {
      if (!state.itemCustomization) return;

      const { modifications } = action.payload;
      const customization = state.itemCustomization;

      // Get selected modifications
      const selectedMods = modifications.filter((mod) =>
        customization.selectedModIds.includes(mod.modification_id)
      );

      if (customization.mode === "add") {
        // Add new item to cart
        const newOrderedItem: OrderedItem = {
          ordered_item_id: Date.now(),
          item_id: customization.menuItem.item_id!,
          name: customization.menuItem.name,
          price: customization.menuItem.price,
          quantity: customization.quantity,
          comments: customization.comments || null,
          modifications: selectedMods,
          category_id: customization.menuItem.category_id || 0,
        };

        state.workingOrder.items.push(newOrderedItem);
      } else if (
        customization.mode === "edit" &&
        customization.editingOrderedItemId
      ) {
        // Update existing item
        const itemIndex = state.workingOrder.items.findIndex(
          (item) => item.ordered_item_id === customization.editingOrderedItemId
        );

        if (itemIndex !== -1) {
          state.workingOrder.items[itemIndex].quantity = customization.quantity;
          state.workingOrder.items[itemIndex].comments =
            customization.comments || null;
          state.workingOrder.items[itemIndex].modifications = selectedMods;
        }
      }

      // Clear customization state
      state.itemCustomization = null;
    },

    // EXISTING: item specific reducers ======
    // add OrderedItem object to workingOrder cart
    addItem: (state, action: PayloadAction<OrderedItem>) => {
      // Check if the item already exists in the cart by item_id
      const existingItemIndex = state.workingOrder.items.findIndex(
        (item) => item.item_id === action.payload.item_id
      );

      if (existingItemIndex !== -1) {
        // If item exists, increase its quantity
        state.workingOrder.items[existingItemIndex].quantity +=
          action.payload.quantity;

        // Also merge any modifications that might be in the new item
        // This assumes we want to keep modifications from both instances
        const existingMods =
          state.workingOrder.items[existingItemIndex].modifications;
        const newMods = action.payload.modifications;

        // Simple approach: just add any new modifications that don't exist by id
        if (newMods && newMods.length > 0) {
          newMods.forEach((newMod) => {
            const modExists = existingMods.some(
              (existingMod) =>
                existingMod.modification_id === newMod.modification_id
            );

            if (!modExists) {
              existingMods.push(newMod);
            }
          });
        }

        // If new item has comments and existing one doesn't, add those comments
        if (
          action.payload.comments &&
          !state.workingOrder.items[existingItemIndex].comments
        ) {
          state.workingOrder.items[existingItemIndex].comments =
            action.payload.comments;
        }
      } else {
        // If item doesn't exist, add it as a new item
        state.workingOrder.items.push(action.payload);
      }
    },

    // remove OrderedItem object to workingOrder cart
    removeItem: (state, action: PayloadAction<OrderedItem>) => {
      state.workingOrder.items = state.workingOrder.items.filter(
        (item) => item.ordered_item_id !== action.payload.ordered_item_id
      );
    },

    // change quantity property of a given OrderedItem object within the cart
    changeItemQuantity: (
      state,
      action: PayloadAction<{ itemId: number; quantity: number }>
    ) => {
      const { itemId, quantity } = action.payload;
      const itemIndex = state.workingOrder.items.findIndex(
        (item) => item.ordered_item_id === itemId
      );

      if (itemIndex !== -1) {
        state.workingOrder.items[itemIndex].quantity = quantity;
      }
    },

    // set comments property of OrderedItem within the cart
    setItemComments: (
      state,
      action: PayloadAction<{ itemId: number; comments: string }>
    ) => {
      const { itemId, comments } = action.payload;
      const itemIndex = state.workingOrder.items.findIndex(
        (item) => item.ordered_item_id === itemId
      );

      if (itemIndex !== -1) {
        state.workingOrder.items[itemIndex].comments = comments;
      }
    },

    //entire order object reducers =======
    clearWorkingOrder: (state) => {
      state.workingOrder = createEmptyOrder();
      state.orderPaid = false;
      state.itemCustomization = null; // Clear customization when clearing order
    },

    setOrderName: (state, action: PayloadAction<string>) => {
      state.workingOrder.name = action.payload;
    },

    setOrderPhone: (state, action: PayloadAction<string>) => {
      state.workingOrder.phone = action.payload;
    },
  },
});

export const {
  // NEW exports
  startItemCustomization,
  clearItemCustomization,
  setCustomizationQuantity,
  incrementCustomizationQuantity,
  decrementCustomizationQuantity,
  setCustomizationComments,
  toggleCustomizationMod,
  saveItemCustomization,
  // EXISTING exports
  addItem,
  removeItem,
  changeItemQuantity,
  setItemComments,
  clearWorkingOrder,
  setOrderName,
  setOrderPhone,
} = salesSlice.actions;

export const selectItemTotal = createSelector(
  [
    (state: RootState, itemId: number) =>
      state.sales.workingOrder.items.find(
        (item) => item.ordered_item_id === itemId
      ),
  ],
  (item) => {
    if (!item) return 0;

    const modPrice = (item.modifications || []).reduce(
      (sum, mod) => sum + mod.price / 100, // Convert from cents
      0
    );

    return (item.price + modPrice) * item.quantity;
  }
);

export const selectCartSubtotal = createSelector(
  [(state: RootState) => state.sales.workingOrder.items],
  (items) => {
    return items.reduce((sum, item) => {
      const modPrice = (item.modifications || []).reduce(
        (modSum, mod) => modSum + mod.price / 100,
        0
      );
      return sum + (item.price + modPrice) * item.quantity;
    }, 0);
  }
);

export const selectTotalItemCount = createSelector(
  [(state: RootState) => state.sales.workingOrder.items],
  (items) => items.reduce((sum, item) => sum + item.quantity, 0)
);

export const selectTaxAmount = createSelector(
  [selectCartSubtotal],
  (subtotal) => subtotal * 0.06
);

// Selector for final total with tax
export const selectOrderTotal = createSelector(
  [selectCartSubtotal, selectTaxAmount],
  (subtotal, tax) => subtotal + tax
);

// Selector for order summary
export const selectOrderSummary = createSelector(
  [
    selectCartSubtotal,
    selectTaxAmount,
    selectOrderTotal,
    selectTotalItemCount,
    (state: RootState) => state.sales.workingOrder.name,
  ],
  (subtotal, tax, total, itemCount, customerName) => ({
    subtotal,
    tax,
    total,
    itemCount,
    customerName,
    hasItems: itemCount > 0,
  })
);

// Selector for checking if order is ready to submit
export const selectOrderReadiness = createSelector(
  [
    (state: RootState) => state.sales.workingOrder.items,
    (state: RootState) => state.sales.workingOrder.name,
  ],
  (items, customerName) => ({
    hasItems: items.length > 0,
    hasCustomerName: customerName.trim().length > 0,
    isReady: items.length > 0 && customerName.trim().length > 0,
  })
);

export default salesSlice.reducer;
