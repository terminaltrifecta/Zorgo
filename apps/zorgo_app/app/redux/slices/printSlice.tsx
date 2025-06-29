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

  printerWidth: 576, // Default width for the image to be printed
  pixelWidth: 300,
  textSize: "text-3xl",
  lineSpacing: "gap-2",
};

// call this to set the available means of connecting to printers
// bluetooth wifi etc
export const enableInterfacesThunk = createAsyncThunk<
  InterfaceType[],
  void,
  { state: RootState }
>("print/enableInterfaces", async (_, { getState, dispatch }) => {
  try {
    const state = (getState() as RootState).print;
    let newInterfaceTypes = [...state.availableInterfaces];

    // Always include LAN interface
    if (!newInterfaceTypes.includes(InterfaceType.Lan)) {
      newInterfaceTypes.push(InterfaceType.Lan);
    }

    // Handle platform-specific interfaces
    if (Platform.OS === "android") {
      // Handle Bluetooth permissions for Android
      let btPermissionGranted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT
      );

      if (!btPermissionGranted) {
        const btStatus = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT
        );
        btPermissionGranted = btStatus === PermissionsAndroid.RESULTS.GRANTED;
      }

      if (
        btPermissionGranted &&
        !newInterfaceTypes.includes(InterfaceType.Bluetooth)
      ) {
        newInterfaceTypes.push(InterfaceType.Bluetooth);
      }

      if (!newInterfaceTypes.includes(InterfaceType.Usb)) {
        newInterfaceTypes.push(InterfaceType.Usb);
        console.log("USB interface added for Android.");
      }
    } else if (Platform.OS === "ios") {
      // Add Bluetooth for iOS (no permissions needed)
      if (!newInterfaceTypes.includes(InterfaceType.Bluetooth)) {
        newInterfaceTypes.push(InterfaceType.Bluetooth);
      }
    }

    console.log("Enabled interface types:", newInterfaceTypes);
    return newInterfaceTypes;
  } catch (error: any) {
    console.error("Error enabling interfaces:", error);
    throw error;
  }
});

// call this to discover available printers given the interface types
export const discoverPrintersThunk = createAsyncThunk<
  Printer[],
  { timeout?: number },
  { state: RootState }
>(
  "print/discoverPrinters",
  async ({ timeout = 3000 }, { getState, dispatch }) => {
    try {
      const { availableInterfaces, discoveryManager } = (
        getState() as RootState
      ).print;

      if (availableInterfaces.length === 0) {
        throw new Error("No interface types available for discovery");
      }

      const newManager =
        await StarDeviceDiscoveryManagerFactory.create(availableInterfaces);
      dispatch(setDiscoveryManager(newManager));

      return new Promise<Printer[]>((resolve, reject) => {
        const foundPrinters: Printer[] = [];
        const discoveryTimeout = setTimeout(() => {
          newManager.stopDiscovery().catch(console.error);
          resolve(foundPrinters);
        }, timeout);

        newManager.onPrinterFound = (printer: StarPrinter) => {
          // Create our printer object
          const newPrinter: Printer = {
            id: printer.connectionSettings.identifier,
            name: printer.information?.model || "Unknown Printer",
            interfaceType: printer.connectionSettings.interfaceType,
            model: printer.information?.model || "Unknown Model",
            status: "available",
          };

          foundPrinters.push(newPrinter);
        };

        newManager.startDiscovery().catch((error) => {
          clearTimeout(discoveryTimeout);
          reject(error);
        });
      });
    } catch (error: any) {
      console.error("Error during printer discovery:", error);
      throw error;
    }
  }
);

// call this and pass a printer id to select the printer you're using
export const selectPrinterThunk = createAsyncThunk<
  Printer,
  string,
  { state: RootState }
>("print/selectPrinter", async (printerId, { getState }) => {
  const { availablePrinters } = (getState() as RootState).print;

  const printer = availablePrinters.find((p: any) => p.id === printerId);
  if (!printer) {
    throw new Error(`Printer with ID ${printerId} not found`);
  }

  return printer;
});

export const printImageThunk = createAsyncThunk<
  void,
  string,
  { state: RootState }
>("print/printImage", async (uri, { getState }) => {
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
        schema: "staging",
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
      })
      .addCase(discoverPrintersThunk.fulfilled, (state, action) => {
        state.availablePrinters = action.payload;
        state.discoveryStatus = "succeeded";
      })
      .addCase(discoverPrintersThunk.rejected, (state, action) => {
        state.discoveryStatus = "failed";
        state.printerError =
          action.error.message || "Failed to discover printers";
      })

      // selectPrinterThunk
      .addCase(selectPrinterThunk.fulfilled, (state, action) => {
        state.selectedPrinter = action.payload;
      })

      // printOrderThunk
      .addCase(printImageThunk.pending, (state) => {
        state.printStatus = "printing";
      })
      .addCase(printImageThunk.fulfilled, (state) => {
        state.printStatus = "success";
      })
      .addCase(printImageThunk.rejected, (state, action) => {
        state.printStatus = "error";
        state.printerError = action.error.message || "Failed to print order";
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
