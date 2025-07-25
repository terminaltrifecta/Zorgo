import {
  createSlice,
  PayloadAction,
  createAsyncThunk,
  createSelector,
} from "@reduxjs/toolkit";
import { RootState } from "../store";
import { MenuItem, BaseItem, Customer, OrderItem, OrderComponent } from "../../interfaces";
import { supabase } from "@/app/supabase/supabase";

// Extended OrderItem for cart with staging info
interface CartItemData extends OrderItem {
  stagingOrderItemId: number;
  base_item_id: number;
  item_name: string;
  base_price: number;
  category_id: number;
  comments?: string;
}

// The definitive interface for the app's working order (shopping cart).
export interface WorkingOrder {
  items: CartItemData[];
  customer: Customer;
}

// This interface defines the state for the item currently being customized in the modal.
interface ItemCustomization {
  baseItem?: BaseItem; // For base item selection (will show variants)
  menuItem?: MenuItem; // For direct menu item selection or selected variant
  mode: "add" | "edit";
  editingItemId?: number; // The item_id of the cart item being edited.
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
      phone: "",
      first_name: "",
      last_name: "",
      email: "",
    },
  };
}

// Function to ensure customer object is valid
function ensureValidCustomer(
  customer: Customer | null | undefined
): Customer {
  if (!customer) {
    return {
      phone: "",
      first_name: "",
      last_name: "",
      email: "",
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
    return items.reduce((total, item) => {
      const itemBasePrice = item.base_price; // Already in dollars
      const componentsPrice = item.components.reduce(
        (sum, component) => sum + (component.upcharge || 0),
        0
      );
      const totalItemPrice = (itemBasePrice + componentsPrice) * item.quantity;
      return total + totalItemPrice;
    }, 0); // Price is already in dollars, no conversion needed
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
        .schema("public")
        .from("customers")
        .select("*")
        .eq("phone_number", phoneNumber)
        .single();

      if (error && error.code !== "PGRST116") throw error;

      return { exists: !!data, customer: data as Customer | null };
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
        baseItem?: BaseItem;
        menuItem?: MenuItem;
        mode: "add" | "edit";
        editingItemId?: number;
      }>
    ) => {
      state.itemCustomization = action.payload;
    },

    // New action for starting customization with base item
    startBaseItemCustomization: (
      state,
      action: PayloadAction<{
        baseItem: BaseItem;
        mode: "add" | "edit";
        editingItemId?: number;
      }>
    ) => {
      state.itemCustomization = {
        baseItem: action.payload.baseItem,
        mode: action.payload.mode,
        editingItemId: action.payload.editingItemId,
      };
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

    setCustomerInfo: (state, action: PayloadAction<Customer>) => {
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
        state.workingOrder.customer.phone = action.payload;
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
  startBaseItemCustomization,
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
