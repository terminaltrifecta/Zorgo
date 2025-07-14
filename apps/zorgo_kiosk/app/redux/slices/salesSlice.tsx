import {
  createSlice,
  PayloadAction,
  createAsyncThunk,
  createSelector,
} from "@reduxjs/toolkit";
import { RootState } from "../store";
import { supabase } from "@/app/supabase/supabase";
import { MenuItemData, CustomerData, CartItemData } from "../../interfaces";
import {
  simulatePaymentSuccess,
  PaymentIntentParamsStaging,
} from "@/app/utils/stripeTerminal";

// The definitive interface for the kiosk's working order (shopping cart).
interface KioskOrder {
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
  workingOrder: KioskOrder;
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

const createEmptyKioskOrder = (): KioskOrder => ({
  items: [],
  customer: {
    phone_number: "",
    first_name: undefined,
    last_name: undefined,
    email: undefined,
    customer_id: undefined,
    points: undefined,
  },
});

const initialState: SalesState = {
  workingOrder: createEmptyKioskOrder(),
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
          (sum, component) => sum + component.price * component.quantity,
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

// --- Payment & Stripe Thunks ---

export const simulatePaymentSuccessThunk = createAsyncThunk(
  "sales/simulatePaymentSuccess",
  async (paymentParams: PaymentIntentParamsStaging, { rejectWithValue }) => {
    // Basic runtime validation to prevent bad requests
    if (!paymentParams.cart?.items?.length) {
      return rejectWithValue("Cart is empty");
    }
    if (!paymentParams.locationId) {
      return rejectWithValue("locationId is required");
    }
    if (!paymentParams.franchiseId) {
      return rejectWithValue("franchiseId is required");
    }

    try {
      console.log(
        "[REDUX] Simulating payment success with params:",
        paymentParams
      );
      const result = await simulatePaymentSuccess(paymentParams);
      console.log("[REDUX] Payment simulation result:", result);
      return result;
    } catch (error: any) {
      console.error("[REDUX] Payment simulation error:", error);
      return rejectWithValue(error.message);
    }
  }
);

export const lookupCustomerByPhone = createAsyncThunk(
  "sales/lookupCustomerByPhone",
  async ({ phoneNumber, franchiseId }: { phoneNumber: string; franchiseId: number }, { rejectWithValue }) => {
    try {
      // Check if user exists in Supabase customers table first
      // Convert phone number to integer to match database bigint type
      const phoneNumberInt = parseInt(phoneNumber.replace(/\D/g, ''), 10);
      console.log('Looking up customer with phone number:', phoneNumberInt);
      
      const { data, error } = await supabase
        .schema("staging")
        .from("customers")
        .select("*")
        .eq("phone_number", phoneNumberInt)
        .single();

      if (error && error.code !== "PGRST116") {
        console.error('Supabase error:', error);
        throw error;
      }

      const customer = data as CustomerData | null;
      console.log('Customer lookup result:', customer ? 'found' : 'not found');

      // Try to initialize ML user with recommendations (non-blocking)
      let mlUser = null;
      try {
        const { initializeUser } = await import('../../services/mlApiService');
        mlUser = await initializeUser(phoneNumber, franchiseId);
        console.log('ML user initialization:', mlUser ? 'success' : 'failed');
        console.log('ML recommendations:', mlUser?.recommendations ? `${mlUser.recommendations.length} items` : 'none');
        
        // Add ML user ID to customer data if both exist
        if (customer && mlUser) {
          customer.ml_user_id = mlUser.user_id;
          customer.ml_recommendations = mlUser.recommendations;
          customer.ml_cache_status = mlUser.cache_status;
        }
      } catch (mlError) {
        console.warn('ML API not available, continuing without ML features:', mlError);
        // Don't fail the entire lookup if ML API is down
      }

      return { 
        exists: !!data, 
        customer,
        mlUser // Include ML user data if available
      };
    } catch (error: any) {
      console.error('Error in lookupCustomerByPhone:', error);
      return rejectWithValue(error.message);
    }
  }
);

// --- Slice Definition ---

let salesSlice = createSlice({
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
      state.workingOrder = createEmptyKioskOrder();
    },

    setCustomerInfo: (state, action: PayloadAction<CustomerData>) => {
      state.workingOrder.customer = action.payload;
    },

    clearCustomerLookup: (state) => {
      state.workingOrder.customer = createEmptyKioskOrder().customer;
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
    builder
      .addCase(simulatePaymentSuccessThunk.fulfilled, (state) => {
        // Reset payment state after successful simulation
        state.stripeTerminal.paymentIntentReady = false;
        state.stripeTerminal.currentPaymentIntent = null;
      })
      .addCase(simulatePaymentSuccessThunk.rejected, (state) => {
        state.stripeTerminal.paymentIntentReady = false;
        state.stripeTerminal.currentPaymentIntent = null;
      })
      .addCase(lookupCustomerByPhone.fulfilled, (state, action) => {
        if (action.payload.exists && action.payload.customer) {
          state.workingOrder.customer = action.payload.customer;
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

// Final, simplified selectors
export const selectOrderTotal = selectCartTotalPrice;

export const selectStripeTerminalState = createSelector(
  [(state: RootState) => state.sales.stripeTerminal],
  (stripeTerminal) => stripeTerminal
);

export const selectPaymentIntentReady = createSelector(
  [(state: RootState) => state.sales.stripeTerminal.paymentIntentReady],
  (paymentIntentReady) => paymentIntentReady
);

export const selectConnectionStage = createSelector(
  [(state: RootState) => state.sales.stripeTerminal.connectionStage],
  (connectionStage) => connectionStage
);

export default salesSlice.reducer;
