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
  CustomerData,
  CustomerDataStaging,
  CartItemDataStaging,
} from "../../interfaces";
import { Platform, PermissionsAndroid, Alert, Linking } from "react-native";
import {
  fetchConnectionToken,
  processPayment,
  processPaymentStaging,
  createPaymentIntentStaging as createPaymentIntentStagingAPI,
} from "@/app/utils/stripeTerminal";
import { createPaymentParamsFromOrder } from "@/app/utils/asyncUtils";
import { 
  orderedItemsToCartDataStaging, 
  createCustomerInfoForStaging 
} from "@/app/utils/stagingTransformations";

// Simplified Order interface for kiosk's working order (cart)
interface KioskOrder {
  items: OrderedItem[];
  customer: CustomerDataStaging;
  // Add staging cart support
  stagingItems?: CartItemDataStaging[];
  useStaging?: boolean; // Flag to indicate which cart format to use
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
  // Stripe Terminal state
  stripeTerminal: {
    connectedReader: any | null;
    sdkInitialized: boolean;
    lastConnectionError: string | null;
  };
}

const createEmptyKioskOrder = (): KioskOrder => ({
  items: [],
  customer: {
    phone_number: "", // Required field
    first_name: undefined,
    last_name: undefined,
    email: undefined,
    customer_id: undefined,
    points: undefined,
  },
  stagingItems: [],
  useStaging: true, // Default to using staging format
});

const initialState: SalesState = {
  workingOrder: createEmptyKioskOrder(),
  orderPaid: false,
  orderTotal: 0,
  itemCustomization: null,
  stripeTerminal: {
    connectedReader: null,
    sdkInitialized: false,
    lastConnectionError: null,
  },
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
      return sum + (mod?.price || 0) / 100;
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
      const itemModsPrice = item.modifications.reduce(
        (modSum, mod) => modSum + mod.price / 100,
        0
      );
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

// New staging cart selectors
export const selectStagingCartTotalPrice = createSelector(
  [(state: RootState) => state.sales.workingOrder.stagingItems || []],
  (items: any[]) => {
    return items.reduce((total, item) => {
      const itemBasePrice = item.base_price / 100; // Convert cents to dollars
      const componentsPrice = item.components.reduce(
        (sum: number, component: any) => sum + (component.price / 100) * component.quantity,
        0
      );
      return total + (itemBasePrice + componentsPrice) * item.quantity;
    }, 0);
  }
);

export const selectStagingCartTotalItems = createSelector(
  [(state: RootState) => state.sales.workingOrder.stagingItems || []],
  (items: any[]) => {
    return items.reduce((total, item) => total + item.quantity, 0);
  }
);

// Universal selectors that work with both old and staging formats
export const selectCartTotalPrice = createSelector(
  [
    (state: RootState) => state.sales.workingOrder.useStaging,
    selectWorkingOrderTotalPrice,
    selectStagingCartTotalPrice,
  ],
  (useStaging, oldPrice, stagingPrice) => {
    return useStaging ? stagingPrice : oldPrice;
  }
);

export const selectCartTotalItems = createSelector(
  [
    (state: RootState) => state.sales.workingOrder.useStaging,
    selectWorkingOrderTotalItems,
    selectStagingCartTotalItems,
  ],
  (useStaging, oldItems, stagingItems) => {
    return useStaging ? stagingItems : oldItems;
  }
);

let nextOrderedItemId = 1; // Simple client-side ID generator for cart items

// --- Payment Thunks (ported from zorgo_app) ---

export const sendOrder = createAsyncThunk(
  "sales/sendOrder",
  async (_, { dispatch, rejectWithValue, getState }) => {
    try {
      const state = (getState() as RootState).sales;
      // Deep copy to avoid reference issues
      const workingOrder = JSON.parse(JSON.stringify(state.workingOrder));
      const { data, error } = await supabase
        .schema("staging")
        .from("orders")
        .insert([workingOrder])
        .select();
      if (error) throw new Error(error.message);
      const orderId = data?.[0]?.order_id || 0;
      const status = data ? "success" : "failed";
      if (status === "success") {
        dispatch(clearWorkingOrder());
      }
      return { status, orderId };
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const createPaymentIntentStaging = createAsyncThunk(
  "sales/createPaymentIntentStaging", 
  async (_, { dispatch, rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const selectedLocation = state.restaurant.SelectedLocation;
      
      if (!selectedLocation?.location_id) {
        throw new Error("No location selected");
      }

      // Convert cart to staging format
      const cartStaging = orderedItemsToCartDataStaging(state.sales.workingOrder.items);
      
      // Convert customer info to staging format
      const customerInfo = createCustomerInfoForStaging(state.sales.workingOrder.customer);
      
      const params = {
        cart: cartStaging,
        time: Date.now(),
        locationId: selectedLocation.location_id.toString(),
        franchiseId: selectedLocation.franchise_id || 1, // Default to 1 if not set
        paymentType: "POS",
        customerInfo
      };

      const paymentIntentData = await createPaymentIntentStagingAPI(params);
      return paymentIntentData;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const createPaymentIntent = createAsyncThunk(
  "sales/createPaymentIntent",
  async (_, { dispatch, rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const selectedLocation = state.restaurant.SelectedLocation;
      if (!selectedLocation?.location_id) {
        throw new Error("No location selected");
      }

      const orderTotal = state.sales.workingOrder.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );

      const response = await fetch("/api/create-payment-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: orderTotal * 100,
          location_id: 7, //selectedLocation.location_id,
          customer: state.sales.workingOrder.customer,
        }),
      });

      if (!response.ok) throw new Error("Failed to create payment intent");
      const paymentData = await response.json();
      return paymentData;
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

export const requestBluetoothPermissions = createAsyncThunk(
  "sales/requestBluetoothPermissions",
  async (_, { rejectWithValue }) => {
    if (Platform.OS === "web") return true;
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
    if (Platform.OS === "ios") return true;
    return false;
  }
);

export const initializeSDK = createAsyncThunk(
  "sales/initializeSDK",
  async (initialize: () => Promise<any>, { rejectWithValue }) => {
    try {
      console.log("🔧 initializeSDK thunk called");

      if (!initialize) {
        console.error(
          "🔧 initialize function not available - check SDK import"
        );
        return rejectWithValue(
          "initialize function not available - check SDK import"
        );
      }

      console.log("🔧 Calling initialize function...");
      const initResult = await initialize();
      console.log("🔧 Initialize result:", initResult);

      if (initResult?.error) {
        console.error("🔧 Initialize returned error:", initResult.error);
        return rejectWithValue(initResult.error.message || initResult.error);
      }

      // Check if initialization returned a connected reader
      if (initResult?.reader) {
        console.log(
          "🔧 SDK initialization returned a connected reader:",
          initResult.reader.id
        );
        return {
          success: true,
          connectedReader: initResult.reader,
        };
      }

      console.log("🔧 SDK initialization completed successfully");
      return { success: true };
    } catch (error: any) {
      console.error("🔧 initializeSDK thunk error:", error);
      return rejectWithValue(error.message);
    }
  }
);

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
      console.log("🔍 Starting reader discovery with config:", discoveryConfig);
      const discoveryPromise = discoverReaders(discoveryConfig);
      const result = await discoveryPromise;
      console.log("🔍 Discovery result:", result);

      if (result?.error) {
        console.error("🔍 Discovery returned error:", result.error);
        return rejectWithValue(result.error.message || result.error);
      }

      return { success: true };
    } catch (error: any) {
      console.error("🔍 Discovery thunk error:", error);
      return rejectWithValue(error.message);
    }
  }
);

export const stopDiscovery = createAsyncThunk(
  "sales/stopDiscovery",
  async (cancelDiscovering: () => Promise<any>, { rejectWithValue }) => {
    try {
      await cancelDiscovering();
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
      scanMode,
    }: {
      connectReader: (config: any, scanMode: string) => Promise<any>;
      connectionConfig: any;
      scanMode: string;
    },
    { rejectWithValue }
  ) => {
    try {
      console.log("Attempting connection with config:", {
        reader: connectionConfig.reader
          ? {
              id: connectionConfig.reader.id,
              serialNumber: connectionConfig.reader.serialNumber,
              deviceType: connectionConfig.reader.deviceType,
              simulated: connectionConfig.reader.simulated,
            }
          : null,
        locationId: connectionConfig.locationId,
        scanMode: scanMode,
        fullReaderObject: connectionConfig.reader ? "Present" : "Missing",
      });

      // The Stripe SDK connectReader expects (params, discoveryMethod)
      // where params is a ConnectReaderParams object
      const result = await connectReader(connectionConfig, "bluetoothScan");

      // Handle the result - it should be { reader, error } or just { reader } or { error }
      if (result?.error) {
        console.error("Connection error details:", result.error);
        return rejectWithValue(result.error.message || result.error);
      }

      if (result?.reader) {
        console.log("Successfully connected to reader:", result.reader?.id);
        return { reader: result.reader };
      }

      // If result is just the reader object directly
      if (result && !result.error && !result.reader) {
        console.log("Successfully connected to reader (direct):", result?.id);
        return { reader: result };
      }

      // No reader and no error - something went wrong
      return rejectWithValue("Connection failed - no reader returned");
    } catch (error: any) {
      console.error("Connection exception:", error);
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

export const completeSimulatedPayment = createAsyncThunk(
  "sales/completeSimulatedPayment",
  async (
    {
      simulatedPaymentIntent,
      selectedTestCard,
    }: { simulatedPaymentIntent: any; selectedTestCard: any },
    { rejectWithValue }
  ) => {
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

export const createConnectionToken = createAsyncThunk(
  "sales/createConnectionToken",
  async (locationId: number | undefined, { getState, rejectWithValue }) => {
    try {
      // If locationId is provided, use it, otherwise get from state
      const state = getState() as RootState;
      const selectedLocation = state.restaurant.SelectedLocation;
      const finalLocationId = locationId || selectedLocation?.location_id;

      if (!finalLocationId) {
        throw new Error(
          "No location selected - cannot create connection token"
        );
      }
      const token = await fetchConnectionToken(finalLocationId);
      return token;
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// Customer lookup functionality
export const lookupCustomerByPhone = createAsyncThunk(
  "sales/lookupCustomerByPhone",
  async (phoneNumber: string, { dispatch, rejectWithValue }) => {
    try {
      console.log("Looking up customer by phone:", phoneNumber);

      const { data, error } = await supabase
        .schema("staging")
        .from("customers")
        .select("*")
        .eq("phone_number", phoneNumber)
        .single();

      console.log("🔍 Customer lookup result:", data, "error:", error);

      if (error && error.code !== "PGRST116") {
        // PGRST116 is the "no rows returned" error - that's expected for new customers
        throw new Error(`Database error: ${error.message}`);
      }

      if (data) {
        // Customer found - return the data in staging format
        return {
          exists: true,
          customer: {
            customer_id: data.customer_id,
            first_name: data.first_name,
            last_name: data.last_name,
            phone_number: String(data.phone_number), // Ensure phone number is always a string
            email: data.email,
            points: data.points,
          } as CustomerDataStaging,
        };
      } else {
        // Customer not found
        return {
          exists: false,
          customer: null,
        };
      }
    } catch (error: any) {
      console.error("Customer lookup error:", error);
      return rejectWithValue(error.message || "Failed to lookup customer");
    }
  }
);

let salesSlice = createSlice({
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
          selectedModIds: existingOrderedItem.modifications.map(
            (mod) => mod.modification_id
          ),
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
      action: PayloadAction<{ allModifications: Modification[] }>
    ) => {
      if (!state.itemCustomization || !state.itemCustomization.menuItem) return;

      const { allModifications } = action.payload; // Pass all available mods to resolve full objects
      const cust = state.itemCustomization;

      const resolvedModifications = cust.selectedModIds.map((modId) => {
        const foundMod = allModifications.find(
          (m) => m.modification_id === modId
        );
        // Ensure a valid Modification object is returned, or handle error/default
        return (
          foundMod || {
            modification_id: modId,
            modification: "Unknown Mod",
            price: 0,
          }
        );
      });

      const orderedItem: OrderedItem = {
        ordered_item_id:
          cust.mode === "edit" && cust.editingOrderedItemId
            ? cust.editingOrderedItemId
            : nextOrderedItemId++,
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

    removeItemFromOrder: (state, action: PayloadAction<number>) => {
      // Expects ordered_item_id
      state.workingOrder.items = state.workingOrder.items.filter(
        (item) => item.ordered_item_id !== action.payload
      );
    },

    updateItemQuantityInOrder: (
      state,
      action: PayloadAction<{ orderedItemId: number; quantity: number }>
    ) => {
      const { orderedItemId, quantity } = action.payload;
      const itemIndex = state.workingOrder.items.findIndex(
        (item) => item.ordered_item_id === orderedItemId
      );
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

    // New staging cart reducers
    addStagingItemToOrder: (
      state,
      action: PayloadAction<CartItemDataStaging>
    ) => {
      const newItem = {
        ...action.payload,
        // Generate a unique ID for tracking
        stagingOrderItemId: Date.now() + Math.random(),
      };
      state.workingOrder.stagingItems = state.workingOrder.stagingItems || [];
      state.workingOrder.stagingItems.push(newItem as any);
      // Ensure we're using staging mode when adding staging items
      state.workingOrder.useStaging = true;
    },

    // New action to directly save a rule-based cart item
    saveRuleBasedCartItem: (
      state,
      action: PayloadAction<CartItemDataStaging>
    ) => {
      const newItem = {
        ...action.payload,
        stagingOrderItemId: Date.now() + Math.random(),
      };
      state.workingOrder.stagingItems = state.workingOrder.stagingItems || [];
      state.workingOrder.stagingItems.push(newItem as any);
      state.workingOrder.useStaging = true;
      // Clear the customization state
      state.itemCustomization = null;
    },

    removeStagingItemFromOrder: (
      state,
      action: PayloadAction<number> // stagingOrderItemId
    ) => {
      state.workingOrder.stagingItems = (state.workingOrder.stagingItems || []).filter(
        (item: any) => item.stagingOrderItemId !== action.payload
      );
    },

    updateStagingItemQuantity: (
      state,
      action: PayloadAction<{ stagingOrderItemId: number; quantity: number }>
    ) => {
      const { stagingOrderItemId, quantity } = action.payload;
      const item = (state.workingOrder.stagingItems || []).find(
        (item: any) => item.stagingOrderItemId === stagingOrderItemId
      );
      if (item) {
        if (quantity <= 0) {
          // Remove item if quantity is 0 or negative
          state.workingOrder.stagingItems = (state.workingOrder.stagingItems || []).filter(
            (item: any) => item.stagingOrderItemId !== stagingOrderItemId
          );
        } else {
          (item as any).quantity = quantity;
        }
      }
    },

    setStagingMode: (state, action: PayloadAction<boolean>) => {
      state.workingOrder.useStaging = action.payload;
    },

    setCustomerFirstName: (state, action: PayloadAction<string>) => {
      state.workingOrder.customer.first_name = action.payload;
    },
    setCustomerLastName: (state, action: PayloadAction<string>) => {
      state.workingOrder.customer.last_name = action.payload;
    },
    setCustomerPhone: (state, action: PayloadAction<string>) => {
      state.workingOrder.customer.phone_number = action.payload;
    },

    setCustomerInfo: (
      state,
      action: PayloadAction<CustomerDataStaging>
    ) => {
      state.workingOrder.customer = action.payload;
    },

    clearCustomerLookup: (state) => {
      state.workingOrder.customer = {
        phone_number: "",
        first_name: undefined,
        last_name: undefined,
        email: undefined,
        customer_id: undefined,
        points: undefined,
      };
    },

    // Stripe Terminal actions
    setConnectedReader: (state, action: PayloadAction<any>) => {
      state.stripeTerminal.connectedReader = action.payload;
      state.stripeTerminal.lastConnectionError = null;
    },

    clearConnectedReader: (state) => {
      state.stripeTerminal.connectedReader = null;
    },

    setSdkInitialized: (state, action: PayloadAction<boolean>) => {
      state.stripeTerminal.sdkInitialized = action.payload;
      if (action.payload) {
        state.stripeTerminal.lastConnectionError = null;
      }
    },

    setConnectionError: (state, action: PayloadAction<string>) => {
      state.stripeTerminal.lastConnectionError = action.payload;
    },

    clearStripeTerminalState: (state) => {
      state.stripeTerminal = {
        connectedReader: null,
        sdkInitialized: false,
        lastConnectionError: null,
      };
    },
  },
  extraReducers: (builder) => {
    builder
      // Handle initializeSDK thunk
      .addCase(initializeSDK.pending, (state) => {
        state.stripeTerminal.sdkInitialized = false;
        state.stripeTerminal.lastConnectionError = null;
      })
      .addCase(initializeSDK.fulfilled, (state, action) => {
        state.stripeTerminal.sdkInitialized = true;
        state.stripeTerminal.lastConnectionError = null;

        // If initialization returned a connected reader, store it
        if (action.payload?.connectedReader) {
          state.stripeTerminal.connectedReader = action.payload.connectedReader;
        }
      })
      .addCase(initializeSDK.rejected, (state, action) => {
        state.stripeTerminal.sdkInitialized = false;
        state.stripeTerminal.lastConnectionError =
          (action.payload as string) ||
          action.error.message ||
          "SDK initialization failed";
      })

      // Handle discoverReaders thunk
      .addCase(discoverReaders.pending, (state) => {
        state.stripeTerminal.lastConnectionError = null;
      })
      .addCase(discoverReaders.fulfilled, (state, action) => {
        state.stripeTerminal.lastConnectionError = null;
      })
      .addCase(discoverReaders.rejected, (state, action) => {
        const errorMessage =
          (action.payload as string) ||
          action.error.message ||
          "Discovery failed";
        state.stripeTerminal.lastConnectionError = errorMessage;

        // CRITICAL: If discovery fails due to SDK not being initialized,
        // reset the SDK state to trigger re-initialization
        if (
          errorMessage.includes("initialize the Stripe Terminal SDK") ||
          errorMessage.includes("SDK not initialized") ||
          errorMessage.includes("First initialize")
        ) {
          console.log(
            "🚨 DISCOVERY FAILED: SDK not initialized, resetting SDK state"
          );
          state.stripeTerminal.sdkInitialized = false;
          state.stripeTerminal.connectedReader = null;
        }
      })

      // Handle connectToReader thunk
      .addCase(connectToReader.pending, (state) => {
        state.stripeTerminal.lastConnectionError = null;
      })
      .addCase(connectToReader.fulfilled, (state, action) => {
        if (action.payload?.reader) {
          state.stripeTerminal.connectedReader = action.payload.reader;
          state.stripeTerminal.lastConnectionError = null;
        }
      })
      .addCase(connectToReader.rejected, (state, action) => {
        state.stripeTerminal.lastConnectionError =
          (action.payload as string) ||
          action.error.message ||
          "Reader connection failed";
        state.stripeTerminal.connectedReader = null;
      })

      // Handle customer lookup thunk
      .addCase(lookupCustomerByPhone.fulfilled, (state, action) => {
        if (action.payload.exists && action.payload.customer) {
          // Set customer info in state when found
          state.workingOrder.customer = action.payload.customer;
        }
      });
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
  addStagingItemToOrder,
  saveRuleBasedCartItem,
  removeStagingItemFromOrder,
  updateStagingItemQuantity,
  setStagingMode,
  setCustomerFirstName,
  setCustomerLastName,
  setCustomerPhone,
  setCustomerInfo,
  clearCustomerLookup,
  setConnectedReader,
  clearConnectedReader,
  setSdkInitialized,
  setConnectionError,
  clearStripeTerminalState,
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
    (state: RootState) =>
      state.sales.workingOrder.items.length > 0
        ? state.sales.workingOrder.items[0].name
        : "",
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
    (state: RootState) =>
      state.sales.workingOrder.items.length > 0
        ? state.sales.workingOrder.items[0].name
        : "",
  ],
  (items, customerName) => ({
    hasItems: items.length > 0,
    hasCustomerName: customerName.trim().length > 0,
    isReady: items.length > 0 && customerName.trim().length > 0,
  })
);

// Stripe Terminal selectors
export const selectConnectedReader = createSelector(
  [(state: RootState) => state.sales.stripeTerminal?.connectedReader || null],
  (connectedReader) => (connectedReader ? { ...connectedReader } : null)
);

export const selectSdkInitialized = createSelector(
  [(state: RootState) => state.sales.stripeTerminal?.sdkInitialized || false],
  (sdkInitialized) => Boolean(sdkInitialized)
);

export const selectConnectionError = createSelector(
  [
    (state: RootState) =>
      state.sales.stripeTerminal?.lastConnectionError || null,
  ],
  (error) => (error ? String(error) : null)
);

export const selectStripeTerminalState = createSelector(
  [
    (state: RootState) =>
      state.sales.stripeTerminal || {
        connectedReader: null,
        sdkInitialized: false,
        lastConnectionError: null,
      },
  ],
  (stripeTerminal) => ({
    connectedReader: stripeTerminal.connectedReader,
    sdkInitialized: Boolean(stripeTerminal.sdkInitialized),
    lastConnectionError: stripeTerminal.lastConnectionError
      ? String(stripeTerminal.lastConnectionError)
      : null,
  })
);

export default salesSlice.reducer;
