// printSlice.ts
import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { Platform, PermissionsAndroid } from "react-native";
import {
  InterfaceType as StarInterfaceType,
  StarConnectionSettings,
  StarXpandCommand,
  StarPrinter,
} from "react-native-star-io10";
import {
  InterfaceType,
  StarDeviceDiscoveryManager,
  StarDeviceDiscoveryManagerFactory,
} from "react-native-star-io10";
import { RootState } from "../store";
import { Printer } from "../../interfaces";
import { secureStorage, STORAGE_KEYS } from "@/app/utils/utils";
import { supabase } from "../../supabase/supabase";
import {
  fetchSingleOrder,
  fetchSingleSupplierOrder,
} from "@/app/utils/asyncUtils";
import RootSiblings from "react-native-root-siblings";
import ViewShot from "react-native-view-shot";
import { OrderReceipt } from "@/app/utils/ReceiptGen";
import { SupplierOrderReceipt } from "@/app/utils/SupplierOrderReceipt";
import { createRef } from "react";
import { View, InteractionManager } from "react-native";
import React from "react";

interface PrintSliceState {
  availableInterfaces: InterfaceType[];
  discoveryManager: StarDeviceDiscoveryManager | null;
  discoveryStatus: "idle" | "loading" | "succeeded" | "failed";
  printerError: string | null;

  // Printer management
  availablePrinters: Printer[];
  selectedPrinter: Printer | null;

  // Print status
  printStatus: "idle" | "printing" | "success" | "error";

  //Printer Customization
  printerWidth: number;
  pixelWidth: number;
  textSize: string;
  lineSpacing: string;
}

const initialState: PrintSliceState = {
  availableInterfaces: [],
  discoveryManager: null,
  discoveryStatus: "idle",
  printerError: null,

  availablePrinters: [],
  selectedPrinter: null,

  printStatus: "idle",

  printerWidth: 576,
  pixelWidth: 384, // Common pixel width for 2-inch/58mm printers, adjust as needed
  textSize: "text-3xl", // Default to a reasonable size
  lineSpacing: "2", // Default line spacing
};

// Secure storage for printer
export const saveSelectedPrinterSecurely = createAsyncThunk(
  "print/saveSelectedPrinterSecurely",
  async (printer: Printer, { rejectWithValue }) => {
    try {
      await secureStorage.setItem(STORAGE_KEYS.SELECTED_PRINTER, JSON.stringify(printer));
      console.log("Printer saved securely:", printer.name);
      return printer;
    } catch (err: any) {
      console.error("Error saving printer securely:", err);
      return rejectWithValue(err.message);
    }
  }
);

export const loadSelectedPrinterSecurely = createAsyncThunk(
  "print/loadSelectedPrinterSecurely",
  async (_, { rejectWithValue }) => {
    try {
      const printerData = await secureStorage.getItem(STORAGE_KEYS.SELECTED_PRINTER);
      if (printerData) {
        const printer = JSON.parse(printerData) as Printer;
        console.log("Printer loaded securely:", printer.name);
        return printer;
      }
      return null;
    } catch (err: any) {
      console.error("Error loading printer securely:", err);
      return rejectWithValue(err.message);
    }
  }
);

export const clearSelectedPrinterSecurely = createAsyncThunk(
  "print/clearSelectedPrinterSecurely",
  async (_, { rejectWithValue }) => {
    try {
      await secureStorage.removeItem(STORAGE_KEYS.SELECTED_PRINTER);
      console.log("Printer cleared securely");
      return null;
    } catch (err: any) {
      console.error("Error clearing printer securely:", err);
      return rejectWithValue(err.message);
    }
  }
);

// Add a thunk to restore printer selection from secure storage
export const restoreSelectedPrinterThunk = createAsyncThunk<
  void,
  void,
  { state: RootState }
>("print/restoreSelectedPrinter", async (_, { getState, dispatch }) => {
  // Skip printer operations on web platform
  if (Platform.OS === 'web') {
    console.log("Web platform detected, skipping printer restore operations");
    return;
  }

  try {
    console.log("Restoring printer from secure storage...");
    
    // First, try to load from secure storage
    const securelyStoredPrinter = await dispatch(loadSelectedPrinterSecurely()).unwrap();
    
    if (securelyStoredPrinter) {
      console.log("Found securely stored printer:", securelyStoredPrinter.name);
      
      // Enable interfaces and discover printers
      await dispatch(enableInterfacesThunk()).unwrap();
      await dispatch(discoverPrintersThunk({ timeout: 5000 })).unwrap();
      
      // Check if the previously selected printer is still available
      const updatedState = (getState() as RootState).print;
      const printerStillAvailable = updatedState.availablePrinters.find(
        (p) => p.id === securelyStoredPrinter.id
      );
      
      if (printerStillAvailable) {
        console.log("Previously selected printer is still available:", securelyStoredPrinter.name);
        dispatch(selectPrinterThunk(securelyStoredPrinter.id));
      } else {
        console.log("Previously selected printer is no longer available, selecting first available");
        if (updatedState.availablePrinters.length > 0) {
          dispatch(selectAndSavePrinterSecurely(updatedState.availablePrinters[0]));
        }
      }
    } else {
      console.log("No securely stored printer found, discovering printers");
      await dispatch(enableInterfacesThunk()).unwrap();
      await dispatch(discoverPrintersThunk({ timeout: 5000 })).unwrap();
      
      // Auto-select first available printer
      const updatedState = (getState() as RootState).print;
      if (updatedState.availablePrinters.length > 0) {
        dispatch(selectAndSavePrinterSecurely(updatedState.availablePrinters[0]));
      }
    }
  } catch (error) {
    console.error("Error restoring printer selection:", error);
  }
});

// Enable interface types first (needed before discovery)
export const enableInterfacesThunk = createAsyncThunk<
  InterfaceType[],
  void,
  { state: RootState }
>("print/enableInterfaces", async (_, { getState }) => {
  // Skip printer interfaces on web platform
  if (Platform.OS === 'web') {
    console.log("App: Web platform detected, skipping printer interface setup");
    return [];
  }

  let newInterfaceTypes: InterfaceType[] = [];

  // Always try to enable LAN first (most reliable)
  try {
    if (!newInterfaceTypes.includes(InterfaceType.Lan)) {
      newInterfaceTypes.push(InterfaceType.Lan);
      console.log("App: LAN interface enabled");
    }
  } catch (error) {
    console.warn("App: Failed to enable LAN interface:", error);
  }

  // Platform-specific interface setup
  if (Platform.OS === "android") {
    // Try to enable USB for Android (priority for direct connection)
    try {
      if (!newInterfaceTypes.includes(InterfaceType.Usb)) {
        newInterfaceTypes.push(InterfaceType.Usb);
        console.log("App: USB interface enabled for Android");
      }
    } catch (error) {
      console.warn("App: Failed to enable USB interface on Android:", error);
    }

    // Try to enable Bluetooth on Android (optional)
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
      if (granted === PermissionsAndroid.RESULTS.GRANTED) {
        if (!newInterfaceTypes.includes(InterfaceType.Bluetooth)) {
          newInterfaceTypes.push(InterfaceType.Bluetooth);
          console.log("App: Bluetooth interface enabled for Android");
        }
      } else {
        console.warn("App: Bluetooth permissions not granted on Android");
      }
    } catch (permissionError) {
      console.warn("App: Failed to get Bluetooth permissions on Android:", permissionError);
    }
  } else if (Platform.OS === "ios") {
    // Try to enable USB for iOS (priority for iPad use case)
    try {
      if (!newInterfaceTypes.includes(InterfaceType.Usb)) {
        newInterfaceTypes.push(InterfaceType.Usb);
        console.log("App: USB interface enabled for iOS");
      }
    } catch (error) {
      console.warn("App: Failed to enable USB interface on iOS:", error);
    }

    // Try to enable Bluetooth for iOS (for wireless printing)
    try {
      if (!newInterfaceTypes.includes(InterfaceType.Bluetooth)) {
        newInterfaceTypes.push(InterfaceType.Bluetooth);
        console.log("App: Bluetooth interface enabled for iOS");
      }
    } catch (bluetoothError) {
      console.warn("App: Failed to enable Bluetooth interface on iOS:", bluetoothError);
      console.warn("App: This may be due to missing NSBluetoothAlwaysUsageDescription in Info.plist");
    }
  }

  console.log("App: Final enabled interface types:", newInterfaceTypes);
  
  // Return at least LAN and USB if available, don't fail the entire process
  if (newInterfaceTypes.length === 0) {
    console.warn("App: No interfaces available, falling back to LAN only");
    newInterfaceTypes.push(InterfaceType.Lan);
  }

  return newInterfaceTypes;
});

// call this to discover available printers given the interface types
export const discoverPrintersThunk = createAsyncThunk<
  Printer[],
  { timeout?: number },
  { state: RootState }
>(
  "print/discoverPrinters",
  async ({ timeout = 15000 }, { getState, dispatch }) => {
    console.log("🔍 DISCOVERY: Starting printer discovery process...");
    
    // Skip printer discovery on web platform
    if (Platform.OS === 'web') {
      console.log("🔍 DISCOVERY: Web platform detected, skipping printer discovery");
      return [];
    }
    
    try {
      const initialInterfaces = getState().print.availableInterfaces;
      console.log("🔍 DISCOVERY: Initial interfaces from state:", initialInterfaces);
      
      if (initialInterfaces.length === 0) {
        console.warn(
          "🔍 DISCOVERY: No interface types available for discovery. Triggering enableInterfacesThunk first."
        );
        await dispatch(enableInterfacesThunk()).unwrap();
        const updatedInterfaces = getState().print.availableInterfaces;
        console.log("🔍 DISCOVERY: Updated interfaces after enable:", updatedInterfaces);
        if (updatedInterfaces.length === 0) {
          throw new Error(
            "🔍 DISCOVERY: Still no interface types available after attempting to enable."
          );
        }
      }

      const currentInterfaces = getState().print.availableInterfaces;
      console.log("🔍 DISCOVERY: Current interfaces for discovery:", currentInterfaces);
      
      if (currentInterfaces.length === 0) {
        throw new Error(
          "🔍 DISCOVERY: No interfaces enabled for discovery even after attempt."
        );
      }

      console.log("🔍 DISCOVERY: Creating StarDeviceDiscoveryManager with interfaces:", currentInterfaces);
      
      let manager;
      try {
        manager = await StarDeviceDiscoveryManagerFactory.create(currentInterfaces);
        console.log("🔍 DISCOVERY: StarDeviceDiscoveryManager created successfully");
      } catch (managerError) {
        console.error("🔍 DISCOVERY: Failed to create StarDeviceDiscoveryManager:", managerError);
        throw managerError;
      }
      
      dispatch(setDiscoveryManager(manager as any));

      return new Promise<Printer[]>((resolve, reject) => {
        const foundPrinters: Printer[] = [];
        console.log(`🔍 DISCOVERY: Starting discovery with ${timeout}ms timeout...`);
        
        const discoveryTimeoutId = setTimeout(() => {
          console.log(`🔍 DISCOVERY: Discovery timed out after ${timeout}ms. Found ${foundPrinters.length} printers.`);
          manager.stopDiscovery().catch((stopError) => {
            console.error("🔍 DISCOVERY: Error stopping discovery:", stopError);
          });
          console.log("🔍 DISCOVERY: Final discovered printers:", foundPrinters);
          resolve(foundPrinters);
        }, timeout);

        manager.onPrinterFound = (printer: StarPrinter) => {
          console.log("🖨️ PRINTER FOUND! Raw printer object:", printer);
          console.log("🖨️ PRINTER FOUND! Connection settings:", printer.connectionSettings);
          console.log("🖨️ PRINTER FOUND! Printer information:", printer.information);
          console.log("🖨️ PRINTER FOUND! Interface type:", printer.connectionSettings.interfaceType);
          console.log("🖨️ PRINTER FOUND! Identifier:", printer.connectionSettings.identifier);
          
          const newPrinter: Printer = {
            id: printer.connectionSettings.identifier,
            name: printer.information?.model || "Unknown Printer",
            interfaceType: printer.connectionSettings.interfaceType,
            model: printer.information?.model || "Unknown Model",
            status: "available",
          };
          
          console.log("🖨️ PRINTER FOUND! Converted printer object:", newPrinter);
          
          if (!foundPrinters.some((p) => p.id === newPrinter.id)) {
            foundPrinters.push(newPrinter);
            console.log(`🖨️ PRINTER ADDED! Total printers found: ${foundPrinters.length}`);
            console.log("🖨️ PRINTER ADDED! Current printer list:", foundPrinters);
          } else {
            console.log("🖨️ PRINTER SKIPPED! Duplicate printer with ID:", newPrinter.id);
          }
        };

        console.log("🔍 DISCOVERY: Starting discovery manager...");
        manager.startDiscovery()
          .then(() => {
            console.log("🔍 DISCOVERY: Discovery started successfully!");
            
            // Add additional USB-specific checks for iOS
            if (Platform.OS === "ios") {
              console.log("🔍 DISCOVERY: iOS detected - checking for USB external accessories...");
              console.log("🔍 DISCOVERY: Make sure your STAR printer is:");
              console.log("🔍 DISCOVERY: 1. Connected via USB cable to iPad");
              console.log("🔍 DISCOVERY: 2. Powered ON");
              console.log("🔍 DISCOVERY: 3. In ready/online state (not sleeping)");
              console.log("🔍 DISCOVERY: 4. Using a compatible STAR printer model");
            }
          })
          .catch((error) => {
            console.error("🔍 DISCOVERY: Failed to start discovery:", error);
            clearTimeout(discoveryTimeoutId);
            reject(error);
          });
      });
    } catch (error: any) {
      console.error("🔍 DISCOVERY: Critical error during printer discovery:", error);
      console.error("🔍 DISCOVERY: Error stack:", error.stack);
      return []; // Return empty array on error
    }
  }
);

export const selectPrinterThunk = createAsyncThunk<
  Printer,
  string,
  { state: RootState }
>("print/selectPrinter", async (printerId, { getState }) => {
  const { availablePrinters } = getState().print;
  const printer = availablePrinters.find((p) => p.id === printerId);
  if (!printer) {
    throw new Error(`App: Printer with ID ${printerId} not found`);
  }
  return printer;
});

// Combined thunk to select and save printer securely
export const selectAndSavePrinterSecurely = createAsyncThunk(
  "print/selectAndSavePrinterSecurely",
  async (printer: Printer, { dispatch, rejectWithValue }) => {
    try {
      // Save to secure storage
      await dispatch(saveSelectedPrinterSecurely(printer)).unwrap();
      
      // Update Redux state - cast to any to avoid TypeScript dispatch type issues
      (dispatch as any)(selectPrinterThunk(printer.id));
      
      return printer;
    } catch (err: any) {
      console.error("Error selecting and saving printer securely:", err);
      return rejectWithValue(err.message);
    }
  }
);

export const printImageThunk = createAsyncThunk<
  void,
  string,
  { state: RootState }
>("print/printImage", async (uri, { getState }) => {
  // Skip print operations on web platform
  if (Platform.OS === 'web') {
    console.log("Web platform detected, skipping print operation");
    return;
  }

  const { selectedPrinter, printerWidth: imageWidth } = (
    getState() as RootState
  ).print;
  if (!selectedPrinter) throw new Error("No printer selected");

  const settings = new StarConnectionSettings();
  settings.interfaceType = selectedPrinter.interfaceType as StarInterfaceType;
  settings.identifier = selectedPrinter.id;

  const imageParam = new StarXpandCommand.Printer.ImageParameter(
    uri,
    imageWidth
  );
  const printer = new StarPrinter(settings);
  try {
    await printer.open();
    const builder = new StarXpandCommand.StarXpandCommandBuilder();
    builder.addDocument(
      new StarXpandCommand.DocumentBuilder().addPrinter(
        new StarXpandCommand.PrinterBuilder()
          .actionPrintImage(imageParam)
          .actionFeedLine(1)
          .actionCut(StarXpandCommand.Printer.CutType.Partial)
      )
    );
    const commands = await builder.getCommands();
    await printer.print(commands);
  } finally {
    await printer.close().catch((closeError) => {
      console.warn("Failed to close printer connection:", closeError);
    });
    await printer.dispose().catch((disposeError) => {
      console.warn("Failed to dispose printer object:", disposeError);
    });
  }
});

// -----------------------------------------------------------------------------
//  Print-request realtime listener
// -----------------------------------------------------------------------------
export const startPrintRequestSubscriptionThunk = createAsyncThunk<
  void,
  void,
  { state: RootState }
>("print/startPrintRequestSubscription", async (_, { getState, dispatch }) => {
  const state = getState() as RootState;
  const locationId = state.restaurant.SelectedLocation?.location_id;

  if (!locationId) {
    console.warn("[PrintListener] No location selected – subscription skipped");
    return;
  }

  // Create channel that listens to broadcast + postgres inserts
  const channel = supabase
    .channel(`print-${locationId}`)
    .on("broadcast", { event: "print-request" }, async (payload) => {
      const raw = payload?.payload as any;
      const orderId = raw?.orderId;
      const isSup = raw?.is_supplier_order === true;
      if (orderId) {
        await handleIncomingPrintRequest(orderId, isSup, dispatch, getState);
      }
    })
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "print_requests",
        filter: `location_id=eq.${locationId}`,
      },
      async (payload) => {
        const orderId = payload.new?.order_id;
        const isSup = payload.new?.is_supplier_order === true;
        if (orderId) {
          await handleIncomingPrintRequest(orderId, isSup, dispatch, getState);
        }
      }
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        console.log(`[PrintListener] Subscribed for location ${locationId}`);
      }
    });
});

// Helper to fetch order, create receipt image and print
async function handleIncomingPrintRequest(
  orderId: number,
  isSupplier: boolean,
  dispatch: any,
  getState: any
) {
  try {
    console.log(
      "[PrintListener] Processing print for order",
      orderId,
      "supplier:",
      isSupplier
    );
    let orderData: any;
    if (isSupplier) {
      const supplierOrder = await fetchSingleSupplierOrder(orderId);
      if (!supplierOrder) {
        console.warn("[PrintListener] Supplier order not found", orderId);
        return;
      }
      orderData = supplierOrder;
    } else {
      const orders = await fetchSingleOrder(orderId);
      if (!orders || orders.length === 0) {
        console.warn("[PrintListener] Order not found", orderId);
        return;
      }
      orderData = orders[0];
    }

    if (!orderData) {
      return;
    }

    const isSupplierOrder = isSupplier;

    const { selectedPrinter } = (getState() as RootState).print;
    if (!selectedPrinter) {
      console.warn("[PrintListener] No printer selected – cannot print");
      return;
    }

    // Generate receipt view off-screen
    const receiptRef = createRef<ViewShot>();
    const sibling = new RootSiblings(
      (
        <View style={{ position: "absolute", opacity: 0, top: -9999 }}>
          {isSupplierOrder ? (
            <SupplierOrderReceipt ref={receiptRef} order={orderData} />
          ) : (
            <OrderReceipt ref={receiptRef} order={orderData} />
          )}
        </View>
      )
    );

    InteractionManager.runAfterInteractions(async () => {
      try {
        if (receiptRef.current?.capture) {
          const uri = await receiptRef.current.capture();
          if (uri) {
            dispatch(printImageThunk(uri));
          } else {
            console.error("[PrintListener] capture returned empty uri");
          }
        } else {
          console.error("[PrintListener] receiptRef capture missing");
        }
      } catch (err) {
        console.error("[PrintListener] Failed to print", err);
      } finally {
        sibling.destroy();
      }
    });
  } catch (err) {
    console.error("[PrintListener] Unexpected error", err);
  }
}

const printSlice = createSlice({
  name: "print",
  initialState,
  reducers: {
    setDiscoveryManager: (
      state,
      action: PayloadAction<StarDeviceDiscoveryManager | null>
    ) => {
      state.discoveryManager = action.payload;
    },
    clearPrinters: (state) => {
      state.availablePrinters = [];
    },
    clearErrors: (state) => {
      state.printerError = null;
    },
    setPrinterWidth: (state, action: PayloadAction<number>) => {
      state.printerWidth = action.payload;
    },
    setPixelWidth: (state, action: PayloadAction<number>) => {
      state.pixelWidth = action.payload;
    },
    setTextSize: (state, action: PayloadAction<string>) => {
      state.textSize = action.payload;
    },
    setLineSpacing: (state, action: PayloadAction<string>) => {
      state.lineSpacing = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // enableInterfacesThunk
      .addCase(enableInterfacesThunk.pending, (state) => {
        state.discoveryStatus = "loading";
      })
      .addCase(enableInterfacesThunk.fulfilled, (state, action) => {
        state.availableInterfaces = action.payload;
        state.discoveryStatus = "succeeded";
      })
      .addCase(enableInterfacesThunk.rejected, (state, action) => {
        state.discoveryStatus = "failed";
        state.printerError =
          action.error.message || "Failed to enable interfaces";
      })

      .addCase(discoverPrintersThunk.pending, (state) => {
        state.discoveryStatus = "loading";
        state.availablePrinters = []; // Clear previous results
      })
      .addCase(discoverPrintersThunk.fulfilled, (state, action) => {
        state.availablePrinters = action.payload;
        state.discoveryStatus = "succeeded";
        state.printerError = null;
      })
      .addCase(discoverPrintersThunk.rejected, (state, action) => {
        state.discoveryStatus = "failed";
        state.printerError =
          action.error.message || "Failed to discover printers";
      })

      // selectPrinterThunk
      .addCase(selectPrinterThunk.fulfilled, (state, action) => {
        state.selectedPrinter = action.payload;
        state.printerError = null;
      })
      .addCase(selectPrinterThunk.rejected, (state, action) => {
        state.printerError = action.error.message || "Failed to select printer";
        state.selectedPrinter = null;
      })
      
      // Secure printer storage
      .addCase(saveSelectedPrinterSecurely.fulfilled, (state, action) => {
        state.selectedPrinter = action.payload;
      })
      .addCase(loadSelectedPrinterSecurely.fulfilled, (state, action) => {
        if (action.payload) {
          state.selectedPrinter = action.payload;
        }
      })
      .addCase(clearSelectedPrinterSecurely.fulfilled, (state) => {
        state.selectedPrinter = null;
      })

      // printImageThunk
      .addCase(printImageThunk.pending, (state) => {
        state.printStatus = "printing";
      })
      .addCase(printImageThunk.fulfilled, (state) => {
        state.printStatus = "success";
        state.printerError = null;
      })
      .addCase(printImageThunk.rejected, (state, action) => {
        state.printStatus = "error";
        state.printerError = action.error.message || "Failed to print image";
      });
  },
});

export const {
  setDiscoveryManager,
  clearPrinters,
  clearErrors,
  setPrinterWidth,
  setPixelWidth,
  setTextSize,
  setLineSpacing,
} = printSlice.actions;
export default printSlice.reducer;
