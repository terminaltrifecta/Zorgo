import {
  createSlice,
  PayloadAction,
  createAsyncThunk,
  createSelector,
} from "@reduxjs/toolkit";
import { RootState } from "../store";
import { supabase } from "@/app/supabase/supabase";
import { MenuItemData, CustomerData, CartItemData } from "../../interfaces";
import { Platform, PermissionsAndroid, Alert, Linking } from "react-native";
import {
  fetchConnectionToken,
  processPaymentStaging,
  createPaymentIntentStaging as createPaymentIntentStagingAPI,
  simulatePaymentSuccess,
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
    connectionStage: "idle" | "discovering" | "connecting" | "connected" | "error";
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

export const createPaymentIntentStaging = createAsyncThunk(
  "sales/createPaymentIntentStaging",
  async (_, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { workingOrder } = state.sales;
      const selectedLocation = state.restaurant.SelectedLocation;

      if (!selectedLocation?.location_id) {
        throw new Error("No location selected");
      }

      const params = {
        cart: { items: workingOrder.items },
        time: Date.now(),
        locationId: selectedLocation.location_id.toString(),
        franchiseId: selectedLocation.franchise_id || 1,
        paymentType: "POS",
        customerInfo: {
          firstName: workingOrder.customer.first_name,
          lastName: workingOrder.customer.last_name,
          email: workingOrder.customer.email,
          phone: workingOrder.customer.phone_number,
        },
      };

      const paymentIntentData = await createPaymentIntentStagingAPI(params);
      return paymentIntentData;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const requestBluetoothPermissions = createAsyncThunk(
  "sales/requestBluetoothPermissions",
  async (_, { rejectWithValue }) => {
    if (Platform.OS !== "android") return true;
    try {
      const permissionsToRequest: any[] = [
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ];
      const results =
        await PermissionsAndroid.requestMultiple(permissionsToRequest);
      const allGranted = Object.values(results).every(
        (result) => result === PermissionsAndroid.RESULTS.GRANTED
      );
      if (!allGranted) {
        Alert.alert(
          "Permissions Required",
          "Bluetooth and Location permissions are required for the payment terminal.",
          [{ text: "OK" }]
        );
        return false;
      }
      return true;
    } catch (error) {
      return false;
    }
  }
);

export const initializeSDK = createAsyncThunk(
  "sales/initializeSDK",
  async (initialize: () => Promise<any>, { rejectWithValue }) => {
    try {
      const initResult = await initialize();
      if (initResult?.error) {
        return rejectWithValue(initResult.error.message);
      }
      return {
        success: true,
        connectedReader: initResult.reader,
      };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

export const discoverReaders = createAsyncThunk(
  "sales/discoverReaders",
  async (
    { discoverReaders }: { discoverReaders: (config: any) => Promise<any> },
    { rejectWithValue }
  ) => {
    try {
      const result = await discoverReaders({
        discoveryMethod: "bluetoothScan",
        simulated: true,
      });
      if (result?.error) {
        return rejectWithValue(result.error.message);
      }
      return { success: true };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

export const connectToReader = createAsyncThunk(
  "sales/connectToReader",
  async (
    {
      connectReader,
      connectionConfig,
    }: { connectReader: (config: any) => Promise<any>; connectionConfig: any },
    { rejectWithValue }
  ) => {
    try {
      const result = await connectReader(connectionConfig);
      if (result?.error) {
        return rejectWithValue(result.error.message);
      }
      return { reader: result.reader };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

export const handlePayment = createAsyncThunk(
  "sales/handlePayment",
  async (
    {
      retrievePaymentIntent,
      collectPaymentMethod,
      confirmPaymentIntent,
      paymentParams,
      prepareOnly = false,
    }: any,
    {}
  ) => {
    try {
      console.log("[REDUX] handlePayment called with prepareOnly:", prepareOnly);
      
      if (prepareOnly) {
        // Just create the payment intent without processing
        const paymentIntentData = await createPaymentIntentStagingAPI(paymentParams);
        console.log("[REDUX] Payment intent created:", paymentIntentData?.id);
        
        const { paymentIntent, error: retrieveError } = await retrievePaymentIntent(
          paymentIntentData.client_secret
        );
        
        if (retrieveError) {
          console.error("[REDUX] Failed to retrieve payment intent:", retrieveError);
          throw new Error(`Retrieve failed: ${retrieveError.message}`);
        }
        
        console.log("[REDUX] Payment intent retrieved successfully");
        return { success: true, paymentIntent, prepared: true };
      }
      
      const result = await processPaymentStaging(
        { retrievePaymentIntent, collectPaymentMethod, confirmPaymentIntent },
        paymentParams
      );
      
      console.log("[REDUX] Payment processing result:", result);
      return result;
    } catch (error: any) {
      console.error("[REDUX] Payment processing error:", error);
      return { error: error.message };
    }
  }
);

export const simulatePaymentSuccessThunk = createAsyncThunk(
  "sales/simulatePaymentSuccess",
  async (paymentParams: any, { rejectWithValue }) => {
    try {
      console.log("[REDUX] Simulating payment success with params:", paymentParams);
      const result = await simulatePaymentSuccess(paymentParams);
      console.log("[REDUX] Payment simulation result:", result);
      return result;
    } catch (error: any) {
      console.error("[REDUX] Payment simulation error:", error);
      return rejectWithValue(error.message);
    }
  }
);

export const createConnectionToken = createAsyncThunk(
  "sales/createConnectionToken",
  async (locationId: number, { rejectWithValue }) => {
    try {
      return await fetchConnectionToken(locationId);
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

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
    setConnectionStage: (state, action: PayloadAction<"idle" | "discovering" | "connecting" | "connected" | "error">) => {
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
      .addCase(initializeSDK.fulfilled, (state, action) => {
        state.stripeTerminal.sdkInitialized = true;
        if (action.payload?.connectedReader) {
          state.stripeTerminal.connectedReader = action.payload.connectedReader;
        }
      })
      .addCase(initializeSDK.rejected, (state, action) => {
        state.stripeTerminal.lastConnectionError = action.payload as string;
      })
      .addCase(connectToReader.fulfilled, (state, action) => {
        if (action.payload?.reader) {
          state.stripeTerminal.connectedReader = action.payload.reader;
        }
      })
      .addCase(connectToReader.rejected, (state, action) => {
        state.stripeTerminal.lastConnectionError = action.payload as string;
        state.stripeTerminal.connectionStage = "error";
      })
      .addCase(handlePayment.fulfilled, (state, action) => {
        if (action.payload && typeof action.payload === 'object' && 'prepared' in action.payload && action.payload.prepared) {
          state.stripeTerminal.paymentIntentReady = true;
          state.stripeTerminal.currentPaymentIntent = (action.payload as any).paymentIntent;
        }
      })
      .addCase(handlePayment.rejected, (state) => {
        state.stripeTerminal.paymentIntentReady = false;
        state.stripeTerminal.currentPaymentIntent = null;
      })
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
