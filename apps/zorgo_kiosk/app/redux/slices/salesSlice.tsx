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

// Simplified Order interface for kiosk's working order (cart)
interface KioskOrder {
  items: OrderedItem[];
  // Add any other kiosk-specific order properties if needed, e.g., session ID
}

// New interface for item being customized
interface ItemCustomization {
  menuItem: MenuItemData;
  quantity: number;
  comments: string;
  selectedModIds: number[]; // Store only IDs, full objects resolved in saveItemCustomization
  mode: "add" | "edit";
  editingOrderedItemId?: number; // This would be the 'ordered_item_id' of the item in the cart
}

interface SalesState {
  workingOrder: KioskOrder;
  orderPaid: boolean;
  orderTotal: number;
  // New state for item customization
  itemCustomization: ItemCustomization | null;
}

const createEmptyKioskOrder = (): KioskOrder => ({
  items: [],
});

const initialState: SalesState = {
  workingOrder: createEmptyKioskOrder(),
  orderPaid: false,
  orderTotal: 0,
  itemCustomization: null,
};

// Selector to calculate total price for the item currently being customized
export const selectCustomizationTotal = createSelector(
  [
    (state: RootState) => state.sales.itemCustomization,
    (state: RootState) => state.restaurant.Modifications, // Get all available modifications
  ],
  (customization, allModifications) => {
    if (!customization || !customization.menuItem) return 0;

    const basePrice = customization.menuItem.price;
    const modsPrice = customization.selectedModIds.reduce((sum, modId) => {
      const mod = allModifications.find((m) => m.modification_id === modId);
      return sum + (mod?.price || 0);
    }, 0);

    return (basePrice + modsPrice) * customization.quantity;
  }
);

// Selector for the total price of the working order (cart)
export const selectWorkingOrderTotalPrice = createSelector(
  [(state: RootState) => state.sales.workingOrder.items],
  (items) => {
    return items.reduce((total, item) => {
      const itemBasePrice = item.price;
      const itemModsPrice = item.modifications.reduce((modSum, mod) => modSum + mod.price, 0);
      return total + (itemBasePrice + itemModsPrice) * item.quantity;
    }, 0);
  }
);

// Selector for the total number of items in the working order (cart)
export const selectWorkingOrderTotalItems = createSelector(
  [(state: RootState) => state.sales.workingOrder.items],
  (items) => {
    return items.reduce((total, item) => total + item.quantity, 0);
  }
);

let nextOrderedItemId = 1; // Simple client-side ID generator for cart items

const salesSlice = createSlice({
  name: "sales",
  initialState,
  reducers: {
    startItemCustomization: (
      state,
      action: PayloadAction<{
        menuItem: MenuItemData;
        mode: "add" | "edit";
        existingOrderedItem?: OrderedItem; // Pass the actual item from the cart if editing
      }>
    ) => {
      const { menuItem, mode, existingOrderedItem } = action.payload;
      if (mode === "edit" && existingOrderedItem) {
        state.itemCustomization = {
          menuItem, // Full MenuItemData for reference
          quantity: existingOrderedItem.quantity,
          comments: existingOrderedItem.comments || "",
          selectedModIds: existingOrderedItem.modifications.map((mod) => mod.modification_id),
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
        state.itemCustomization.selectedModIds = selectedMods.filter((id) => id !== modId);
      } else {
        state.itemCustomization.selectedModIds.push(modId);
      }
    },

    saveItemCustomization: (
      state,
      action: PayloadAction<{ allModifications: Modification[] }>
    ) => {
      if (!state.itemCustomization || !state.itemCustomization.menuItem) return;

      const { allModifications } = action.payload; // Pass all available mods to resolve full objects
      const cust = state.itemCustomization;

      const resolvedModifications = cust.selectedModIds.map(modId => {
        const foundMod = allModifications.find(m => m.modification_id === modId);
        // Ensure a valid Modification object is returned, or handle error/default
        return foundMod || { modification_id: modId, modification: "Unknown Mod", price: 0 }; 
      });

      const orderedItem: OrderedItem = {
        ordered_item_id: cust.mode === 'edit' && cust.editingOrderedItemId ? cust.editingOrderedItemId : nextOrderedItemId++,
        item_id: cust.menuItem.item_id!,
        name: cust.menuItem.name,
        price: cust.menuItem.price, // Base price, actual price calculated with mods
        image: cust.menuItem.image, // Added image from menuItem
        quantity: cust.quantity,
        comments: cust.comments,
        modifications: resolvedModifications,
        category_id: cust.menuItem.category_id,
      };

      if (cust.mode === "edit" && cust.editingOrderedItemId !== undefined) {
        const index = state.workingOrder.items.findIndex(
          (item) => item.ordered_item_id === cust.editingOrderedItemId
        );
        if (index !== -1) {
          state.workingOrder.items[index] = orderedItem;
        }
      } else {
        state.workingOrder.items.push(orderedItem);
      }
      state.itemCustomization = null; // Clear customization state after saving
    },

    removeItemFromOrder: (state, action: PayloadAction<number>) => { // Expects ordered_item_id
      state.workingOrder.items = state.workingOrder.items.filter(
        (item) => item.ordered_item_id !== action.payload
      );
    },

    updateItemQuantityInOrder: (state, action: PayloadAction<{ orderedItemId: number; quantity: number }>) => {
        const { orderedItemId, quantity } = action.payload;
        const itemIndex = state.workingOrder.items.findIndex(item => item.ordered_item_id === orderedItemId);
        if (itemIndex !== -1 && quantity > 0) {
            state.workingOrder.items[itemIndex].quantity = quantity;
        } else if (itemIndex !== -1 && quantity <= 0) {
            // Optionally remove if quantity is zero or less
            state.workingOrder.items.splice(itemIndex, 1);
        }
    },

    clearWorkingOrder: (state) => {
      state.workingOrder = createEmptyKioskOrder();
      nextOrderedItemId = 1; // Reset ID counter
    },
  },
});

export const {
  startItemCustomization,
  clearItemCustomization,
  setCustomizationQuantity,
  incrementCustomizationQuantity,
  decrementCustomizationQuantity,
  setCustomizationComments,
  toggleCustomizationMod,
  saveItemCustomization,
  removeItemFromOrder,
  updateItemQuantityInOrder,
  clearWorkingOrder,
} = salesSlice.actions;

export const selectItemTotal = createSelector(
  [
    (state: RootState, itemId: number) =>
      state.sales.workingOrder.items.find(
        (item) => item.ordered_item_id === itemId,
      ),
  ],
  (item) => {
    if (!item) return 0;

    const modPrice = (item.modifications || []).reduce(
      (sum, mod) => sum + mod.price / 100, // Convert from cents
      0,
    );

    return (item.price + modPrice) * item.quantity;
  },
);

export const selectCartSubtotal = createSelector(
  [(state: RootState) => state.sales.workingOrder.items],
  (items) => {
    return items.reduce((sum, item) => {
      const modPrice = (item.modifications || []).reduce(
        (modSum, mod) => modSum + mod.price / 100,
        0,
      );
      return sum + (item.price + modPrice) * item.quantity;
    }, 0);
  },
);

export const selectTotalItemCount = createSelector(
  [(state: RootState) => state.sales.workingOrder.items],
  (items) => items.reduce((sum, item) => sum + item.quantity, 0),
);

export const selectTaxAmount = createSelector(
  [selectCartSubtotal],
  (subtotal) => subtotal * 0.06,
);

// Selector for final total with tax
export const selectOrderTotal = createSelector(
  [selectCartSubtotal, selectTaxAmount],
  (subtotal, tax) => subtotal + tax,
);

// Selector for order summary
export const selectOrderSummary = createSelector(
  [
    selectCartSubtotal,
    selectTaxAmount,
    selectOrderTotal,
    selectTotalItemCount,
    (state: RootState) => state.sales.workingOrder.items.length > 0 ? state.sales.workingOrder.items[0].name : "",
  ],
  (subtotal, tax, total, itemCount, customerName) => ({
    subtotal,
    tax,
    total,
    itemCount,
    customerName,
    hasItems: itemCount > 0,
  }),
);

// Selector for checking if order is ready to submit
export const selectOrderReadiness = createSelector(
  [
    (state: RootState) => state.sales.workingOrder.items,
    (state: RootState) => state.sales.workingOrder.items.length > 0 ? state.sales.workingOrder.items[0].name : "",
  ],
  (items, customerName) => ({
    hasItems: items.length > 0,
    hasCustomerName: customerName.trim().length > 0,
    isReady: items.length > 0 && customerName.trim().length > 0,
  }),
);

export default salesSlice.reducer;
