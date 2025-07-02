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
import { PermissionsAndroid, Platform, Alert, Linking } from "react-native";
import { fetchConnectionToken } from "@/app/utils/stripeTerminal";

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
  workingOrder: Order;
  orderPaid: boolean;
  orderTotal: number;
  // New state for item customization
  itemCustomization: ItemCustomization | null;
}

// Function to create a fresh empty order
const createEmptyOrder = (): Order => ({
  order_id: 0,
  items: [],
  time_placed: Date.now().toString(),
  time_requested: 0,
  order_status_id: 0,
  location_id: 0,
  customer: {
    customer_id: 0,
    first_name: "",
    last_name: "",
    email: "",
    phone_number: "",
  },
});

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

//send order to supabase/print
export const sendOrder = createAsyncThunk(
  "sales/sendOrder",
  async (_, { dispatch, rejectWithValue, getState }) => {
    try {
      const state = (getState() as RootState).sales;
      // Create a deep copy of working order to avoid reference issues
      const workingOrder = JSON.parse(JSON.stringify(state.workingOrder));

      //build workingOrder
      const { data, error } = await supabase
        .from("orders")
        .insert([workingOrder])
        .select();

      if (error) throw new Error(error.message);

      const orderId = data?.[0]?.order_id || 0;
      const status = data ? "success" : "failed";

      //print order ticket if successful
      if (status === "success") {
        // Printing logic could be added here or triggered via another action
        dispatch(clearWorkingOrder());
      }

      return { status, orderId };
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

//create stripe payment intent
export const createPaymentIntent = createAsyncThunk(
  "sales/createPaymentIntent",
  async (_, { dispatch, rejectWithValue, getState }) => {
    try {
      const state = (getState() as RootState).sales;
      const orderTotal = state.workingOrder.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );

      const response = await fetch("/api/create-payment-intent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: orderTotal * 100, // convert to cents for Stripe
          order_id: state.workingOrder.order_id,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create payment intent");
      }

      const paymentData = await response.json();
      return paymentData;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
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

// Thunk for checking Bluetooth permissions
export const checkBluetoothPermissions = createAsyncThunk(
  "sales/checkBluetoothPermissions",
  async (_, { rejectWithValue }) => {
    if (Platform.OS === "web") {
      return "✅ Web - No permissions required";
    }
    if (Platform.OS === "android") {
      try {
        const androidVersion = parseInt(
          Platform.constants.Release as string,
          10
        );
        let permissionsToCheck: any[] = [];
        if (androidVersion >= 12) {
          permissionsToCheck = [
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          ];
        } else {
          permissionsToCheck = [
            PermissionsAndroid.PERMISSIONS.BLUETOOTH,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADMIN,
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          ];
        }
        const results = await Promise.all(
          permissionsToCheck.map((permission: any) =>
            PermissionsAndroid.check(permission)
          )
        );
        const grantedCount = results.filter(Boolean).length;
        const totalCount = permissionsToCheck.length;
        if (grantedCount === totalCount) {
          return "✅ All permissions granted";
        } else {
          return `❌ ${grantedCount}/${totalCount} permissions granted`;
        }
      } catch (error) {
        return `❌ Error checking permissions: ${error}`;
      }
    }
    if (Platform.OS === "ios") {
      return "ℹ️ iOS - Check Info.plist entries";
    }
    return "❓ Unknown platform";
  }
);

// Thunk for initializing the SDK (requires initialize method from useStripeTerminal)
export const initializeSDK = createAsyncThunk(
  "sales/initializeSDK",
  async (initialize: () => Promise<any>, { rejectWithValue }) => {
    try {
      if (!initialize) {
        throw new Error("initialize function not available - check SDK import");
      }
      const initResult = await initialize();
      if (initResult?.error) {
        return { error: initResult.error.message };
      }
      return { success: true };
    } catch (error: any) {
      return { error: error.message };
    }
  }
);

// Thunk for discovering readers (requires discoverReaders, cancelDiscovering, and config)
export const discoverReaders = createAsyncThunk(
  "sales/discoverReaders",
  async (
    {
      discoverReaders,
      cancelDiscovering,
      discoveryConfig,
    }: {
      discoverReaders: (config: any) => Promise<any>;
      cancelDiscovering: () => Promise<any>;
      discoveryConfig: any;
    },
    { rejectWithValue }
  ) => {
    try {
      const discoveryPromise = discoverReaders(discoveryConfig);
      // Optionally, you can handle auto-cancel after a timeout here if needed
      return await discoveryPromise;
    } catch (error: any) {
      return { error: error.message };
    }
  }
);

// Thunk for stopping discovery (requires cancelDiscovering)
export const stopDiscovery = createAsyncThunk(
  "sales/stopDiscovery",
  async (cancelDiscovering: () => Promise<any>, { rejectWithValue }) => {
    try {
      await cancelDiscovering();
      return { success: true };
    } catch (error: any) {
      return { error: error.message };
    }
  }
);

// Thunk for connecting to a reader (requires connectReader and config)
export const connectToReader = createAsyncThunk(
  "sales/connectToReader",
  async (
    {
      connectReader,
      connectionConfig,
      scanMode,
    }: {
      connectReader: (config: any, scanMode: string) => Promise<any>;
      connectionConfig: any;
      scanMode: string;
    },
    { rejectWithValue }
  ) => {
    try {
      const result = await connectReader(connectionConfig, "bluetoothScan");
      if (result?.error) {
        return { error: result.error.message };
      }
      return { reader: result?.reader || result };
    } catch (error: any) {
      return { error: error.message };
    }
  }
);

// Thunk for handling payment (requires payment SDK methods and params)
export const handlePayment = createAsyncThunk(
  "sales/handlePayment",
  async (
    {
      retrievePaymentIntent,
      collectPaymentMethod,
      confirmPaymentIntent,
      paymentParams,
      processPayment,
    }: {
      retrievePaymentIntent: any;
      collectPaymentMethod: any;
      confirmPaymentIntent: any;
      paymentParams: any;
      processPayment: any;
    },
    { rejectWithValue }
  ) => {
    try {
      const result = await processPayment(
        {
          retrievePaymentIntent,
          collectPaymentMethod,
          confirmPaymentIntent,
        },
        paymentParams
      );
      return result;
    } catch (error: any) {
      return { error: error.message };
    }
  }
);

// Thunk for completing simulated payment (for web/test only)
export const completeSimulatedPayment = createAsyncThunk(
  "sales/completeSimulatedPayment",
  async (
    {
      simulatedPaymentIntent,
      selectedTestCard,
    }: {
      simulatedPaymentIntent: any;
      selectedTestCard: any;
    },
    { rejectWithValue }
  ) => {
    // Simulate processing time
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const isSuccess =
      !selectedTestCard.method.includes("declined") &&
      !selectedTestCard.method.includes("error");
    if (isSuccess) {
      return { success: true };
    } else {
      return { error: `Payment declined: ${selectedTestCard.name}` };
    }
  }
);

// Thunk for requesting Bluetooth permissions
export const requestBluetoothPermissions = createAsyncThunk(
  "sales/requestBluetoothPermissions",
  async (_, { rejectWithValue }) => {
    if (Platform.OS === "web") {
      return true;
    }
    if (Platform.OS === "android") {
      try {
        const androidVersion = parseInt(
          Platform.constants.Release as string,
          10
        );
        let permissionsToRequest: any[] = [];
        if (androidVersion >= 12) {
          permissionsToRequest = [
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          ];
        } else {
          permissionsToRequest = [
            PermissionsAndroid.PERMISSIONS.BLUETOOTH,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADMIN,
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
          ];
        }
        const results =
          await PermissionsAndroid.requestMultiple(permissionsToRequest);
        const allGranted = Object.values(results).every(
          (result) => result === PermissionsAndroid.RESULTS.GRANTED
        );
        if (!allGranted) {
          const deniedPermissions = Object.entries(results)
            .filter(
              ([, result]) => result !== PermissionsAndroid.RESULTS.GRANTED
            )
            .map(([permission]) => permission);
          Alert.alert(
            "Permissions Required",
            `The following permissions are required for Stripe Terminal:\n\n${deniedPermissions.join("\n")}\n\nPlease grant these permissions and try again.`,
            [
              { text: "Cancel", style: "cancel" },
              { text: "Open Settings", onPress: () => Linking.openSettings() },
            ]
          );
          return false;
        }
        return true;
      } catch (error) {
        Alert.alert(
          "Permission Error",
          `Failed to request permissions: ${error}`
        );
        return false;
      }
    }
    if (Platform.OS === "ios") {
      return true;
    }
    return false;
  }
);

// Thunk for creating connection token
export const createConnectionToken = createAsyncThunk(
  "sales/createConnectionToken",
  async (_, { getState, rejectWithValue }) => {
    try {
      const state = getState() as RootState;
      const selectedLocation = state.restaurant.SelectedLocation;
      const locationId = selectedLocation?.location_id;

      if (!locationId) {
        throw new Error(
          "No location selected - cannot create connection token"
        );
      }

      const token = await fetchConnectionToken(locationId);
      return token;
    } catch (error: any) {
      return rejectWithValue(error.message);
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
          comments: customization.comments || undefined,
          modifications: selectedMods,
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
            customization.comments || undefined;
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
          state.workingOrder.items[existingItemIndex].modifications || [];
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
          // Update the modifications array
          state.workingOrder.items[existingItemIndex].modifications =
            existingMods;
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

    // Customer information actions
    setCustomerFirstName: (state, action: PayloadAction<string>) => {
      state.workingOrder.customer.first_name = action.payload;
    },

    setCustomerLastName: (state, action: PayloadAction<string>) => {
      state.workingOrder.customer.last_name = action.payload;
    },

    setCustomerEmail: (state, action: PayloadAction<string>) => {
      state.workingOrder.customer.email = action.payload;
    },

    setCustomerPhone: (state, action: PayloadAction<string>) => {
      state.workingOrder.customer.phone_number = action.payload;
    },

    setCustomerInfo: (
      state,
      action: PayloadAction<{
        first_name: string;
        last_name: string;
        email: string;
        phone_number: string;
      }>
    ) => {
      const { first_name, last_name, email, phone_number } = action.payload;
      state.workingOrder.customer.first_name = first_name;
      state.workingOrder.customer.last_name = last_name;
      state.workingOrder.customer.email = email;
      state.workingOrder.customer.phone_number = phone_number;
    },

    //dispatch time.now
    setOrderTime: (state) => {
      state.workingOrder.time_placed = Date.now().toString();
    },

    setTimeRequested: (state, action: PayloadAction<number>) => {
      state.workingOrder.time_requested = action.payload;
    },

    //set to store.selectedLocation
    setLocation: (state, action: PayloadAction<number>) => {
      state.workingOrder.location_id = action.payload;
    },

    /*
    come up with a way to have a specific status id for tickets?
    people dont usually mark in person orders as complete
    they just give it out
    */
    setStatusId: (state, action: PayloadAction<number>) => {
      state.workingOrder.order_status_id = action.payload;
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
  // Customer information exports
  setCustomerFirstName,
  setCustomerLastName,
  setCustomerEmail,
  setCustomerPhone,
  setCustomerInfo,
  setOrderTime,
  setTimeRequested,
  setLocation,
  setStatusId,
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

// Selector for customer name (combining first and last name)
export const selectCustomerName = createSelector(
  [(state: RootState) => state.sales.workingOrder.customer],
  (customer) =>
    `${customer.first_name || ""} ${customer.last_name || ""}`.trim()
);

// Selector for order summary
export const selectOrderSummary = createSelector(
  [
    selectCartSubtotal,
    selectTaxAmount,
    selectOrderTotal,
    selectTotalItemCount,
    selectCustomerName,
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
    (state: RootState) => state.sales.workingOrder.customer,
  ],
  (items, customer) => {
    const hasCustomerInfo =
      (customer.first_name || "").trim().length > 0 &&
      (customer.last_name || "").trim().length > 0 &&
      (customer.phone_number || "").trim().length > 0;

    return {
      isReady: items.length > 0 && hasCustomerInfo,
    };
  }
);

export default salesSlice.reducer;
