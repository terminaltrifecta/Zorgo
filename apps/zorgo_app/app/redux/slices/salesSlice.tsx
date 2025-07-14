import {
  createSlice,
  PayloadAction,
  createAsyncThunk,
  createSelector,
} from "@reduxjs/toolkit";
import { RootState } from "../store";
import { MenuItemData, CustomerData, CartItemData } from "../../interfaces";
import { supabase } from "@/app/supabase/supabase";

// The definitive interface for the app's working order (shopping cart).
export interface WorkingOrder {
  items: CartItemData[];
  customer: CustomerData;
}

// This interface defines the state for the item currently being customized in the modal.
interface ItemCustomization {
  menuItem: MenuItemData;
  mode: "add" | "edit";
  editingItemId?: number; // The stagingOrderItemId of the cart item being edited.
}

interface SalesState {
  workingOrder: WorkingOrder;
  itemCustomization: ItemCustomization | null;
  stripeTerminal: {
    connectedReader: any | null;
    sdkInitialized: boolean;
    lastConnectionError: string | null;
    paymentIntentReady: boolean;
    currentPaymentIntent: any | null;
    connectionStage:
      | "idle"
      | "discovering"
      | "connecting"
      | "connected"
      | "error";
  };
}

// Function to create a fresh empty order
function createEmptyOrder(): WorkingOrder {
  return {
    items: [],
    customer: {
      phone_number: "",
      first_name: "",
      last_name: "",
      email: "",
      points: 0,
    },
  };
}

// Function to ensure customer object is valid
function ensureValidCustomer(
  customer: CustomerData | null | undefined
): CustomerData {
  if (!customer) {
    return {
      phone_number: "",
      first_name: "",
      last_name: "",
      email: "",
      points: 0,
    };
  }
  return customer;
}

const initialState: SalesState = {
  workingOrder: createEmptyOrder(),
  itemCustomization: null,
  stripeTerminal: {
    connectedReader: null,
    sdkInitialized: false,
    lastConnectionError: null,
    paymentIntentReady: false,
    currentPaymentIntent: null,
    connectionStage: "idle",
  },
};

// --- Selectors ---

export const selectCartTotalPrice = createSelector(
  [(state: RootState) => state.sales.workingOrder.items],
  (items: CartItemData[]) => {
    return (
      items.reduce((total, item) => {
        const itemBasePrice = item.base_price; // Already in cents
        const componentsPrice = item.components.reduce(
          (sum, component) => sum + component.total_price,
          0
        );
        const totalItemPriceInCents =
          (itemBasePrice + componentsPrice) * item.quantity;
        return total + totalItemPriceInCents;
      }, 0) / 100
    ); // Convert final total from cents to dollars for display
  }
);

export const selectCartTotalItems = createSelector(
  [(state: RootState) => state.sales.workingOrder.items],
  (items: CartItemData[]) => {
    return items.reduce((total, item) => total + item.quantity, 0);
  }
);

export const selectConnectedReader = (state: RootState) =>
  state.sales.stripeTerminal.connectedReader;

export const selectStripeTerminalState = createSelector(
  [(state: RootState) => state.sales.stripeTerminal],
  (stripeTerminal) => stripeTerminal
);

export const selectConnectionStage = createSelector(
  [(state: RootState) => state.sales.stripeTerminal.connectionStage],
  (connectionStage) => connectionStage
);

// Customer lookup thunk
export const lookupCustomerByPhone = createAsyncThunk(
  "sales/lookupCustomerByPhone",
  async (phoneNumber: string, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("customers")
        .select("*")
        .eq("phone_number", phoneNumber)
        .single();

      if (error && error.code !== "PGRST116") throw error;

      return { exists: !!data, customer: data as CustomerData | null };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// --- Slice Definition ---

const salesSlice = createSlice({
  name: "sales",
  initialState,
  reducers: {
    startItemCustomization: (
      state,
      action: PayloadAction<{
        menuItem: MenuItemData;
        mode: "add" | "edit";
        editingItemId?: number;
      }>
    ) => {
      state.itemCustomization = action.payload;
    },

    clearItemCustomization: (state) => {
      state.itemCustomization = null;
    },

    saveItemToCart: (state, action: PayloadAction<CartItemData>) => {
      const newItem = action.payload;
      const existingItemIndex = state.workingOrder.items.findIndex(
        (item) => item.stagingOrderItemId === newItem.stagingOrderItemId
      );

      if (existingItemIndex !== -1) {
        // Update existing item
        state.workingOrder.items[existingItemIndex] = newItem;
      } else {
        // Add new item
        state.workingOrder.items.push(newItem);
      }
      state.itemCustomization = null; // Close modal after save
    },

    removeItemFromCart: (state, action: PayloadAction<number>) => {
      state.workingOrder.items = state.workingOrder.items.filter(
        (item) => item.stagingOrderItemId !== action.payload
      );
    },

    clearWorkingOrder: (state) => {
      state.workingOrder = createEmptyOrder();
      state.itemCustomization = null;
    },

    setCustomerInfo: (state, action: PayloadAction<CustomerData>) => {
      state.workingOrder.customer = ensureValidCustomer(action.payload);
    },

    setOrderName: (state, action: PayloadAction<string>) => {
      // For backward compatibility - map name to customer first_name
      if (state.workingOrder.customer) {
        state.workingOrder.customer.first_name = action.payload;
      }
    },

    setOrderPhone: (state, action: PayloadAction<string>) => {
      if (state.workingOrder.customer) {
        state.workingOrder.customer.phone_number = action.payload;
      }
    },

    clearCustomerLookup: (state) => {
      state.workingOrder.customer = createEmptyOrder().customer;
    },

    // Stripe Terminal Reducers
    setConnectedReader: (state, action: PayloadAction<any>) => {
      state.stripeTerminal.connectedReader = action.payload;
      state.stripeTerminal.lastConnectionError = null;
      state.stripeTerminal.connectionStage = "connected";
    },
    clearConnectedReader: (state) => {
      state.stripeTerminal.connectedReader = null;
      state.stripeTerminal.connectionStage = "idle";
    },
    setSdkInitialized: (state, action: PayloadAction<boolean>) => {
      state.stripeTerminal.sdkInitialized = action.payload;
    },
    setConnectionError: (state, action: PayloadAction<string>) => {
      state.stripeTerminal.lastConnectionError = action.payload;
      state.stripeTerminal.connectionStage = "error";
    },
    setConnectionStage: (
      state,
      action: PayloadAction<
        "idle" | "discovering" | "connecting" | "connected" | "error"
      >
    ) => {
      state.stripeTerminal.connectionStage = action.payload;
    },
    setPaymentIntentReady: (state, action: PayloadAction<boolean>) => {
      state.stripeTerminal.paymentIntentReady = action.payload;
    },
    setCurrentPaymentIntent: (state, action: PayloadAction<any>) => {
      state.stripeTerminal.currentPaymentIntent = action.payload;
    },
    clearStripeTerminalState: (state) => {
      state.stripeTerminal = initialState.stripeTerminal;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(lookupCustomerByPhone.fulfilled, (state, action) => {
      if (action.payload.exists && action.payload.customer) {
        state.workingOrder.customer = ensureValidCustomer(
          action.payload.customer
        );
      }
    });
  },
});

export const {
  startItemCustomization,
  clearItemCustomization,
  saveItemToCart,
  removeItemFromCart,
  clearWorkingOrder,
  setCustomerInfo,
  setOrderName,
  setOrderPhone,
  clearCustomerLookup,
  setConnectedReader,
  clearConnectedReader,
  setSdkInitialized,
  setConnectionError,
  setConnectionStage,
  setPaymentIntentReady,
  setCurrentPaymentIntent,
  clearStripeTerminalState,
} = salesSlice.actions;

// Legacy selectors for backward compatibility
export const selectCartSubtotal = selectCartTotalPrice;
export const selectTotalItemCount = selectCartTotalItems;

export const selectOrderTotal = createSelector(
  [selectCartTotalPrice],
  (subtotal) => subtotal // For now, no tax calculation
);

export const selectTaxAmount = createSelector(
  [selectCartTotalPrice],
  () => 0 // No tax for now
);

export const selectOrderSummary = createSelector(
  [
    selectCartSubtotal,
    selectTaxAmount,
    selectOrderTotal,
    selectTotalItemCount,
    (state: RootState) => state.sales.workingOrder.customer?.first_name,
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

export default salesSlice.reducer;
