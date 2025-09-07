// printSlice.ts for Kiosk
import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { Platform, PermissionsAndroid, Permission } from "react-native";
import {
  InterfaceType as StarInterfaceType,
  StarConnectionSettings,
  StarXpandCommand,
  StarPrinter,
  InterfaceType,
  StarDeviceDiscoveryManager,
  StarDeviceDiscoveryManagerFactory,
} from "react-native-star-io10";
import { RootState } from "../store"; // Adjusted path
import { Printer } from "../../interfaces"; // Adjusted path

// Store discovery manager outside the Redux store
// This prevents serialization issues
let discoveryManagerInstance: StarDeviceDiscoveryManager | null = null;

interface PrintSliceState {
  availableInterfaces: InterfaceType[];
  // We'll store a boolean flag instead of the full manager object
  discoveryManagerActive: boolean;
  discoveryStatus: "idle" | "loading" | "succeeded" | "failed";
  printerError: string | null;
  availablePrinters: Printer[];
  selectedPrinter: Printer | null;
  printStatus: "idle" | "printing" | "success" | "error";
  printerWidth: number;
  pixelWidth: number;
  textSize: string;
  lineSpacing: string;
}

const initialState: PrintSliceState = {
  availableInterfaces: [],
  discoveryManagerActive: false,
  discoveryStatus: "idle",
  printerError: null,
  availablePrinters: [],
  selectedPrinter: null,
  printStatus: "idle",
  printerWidth: 576,
  pixelWidth: 384, // Common pixel width for 2-inch/58mm printers, adjust as needed
  textSize: "text-base", // Default to a smaller size for kiosk receipts
  lineSpacing: "gap-1", // Default to smaller line spacing
};

export const enableInterfacesThunk = createAsyncThunk<
  InterfaceType[],
  void,
  { state: RootState }
>("print/enableInterfaces", async (_, { getState }) => {
  try {
    let newInterfaceTypes: InterfaceType[] = [];

    if (!newInterfaceTypes.includes(InterfaceType.Lan)) {
      newInterfaceTypes.push(InterfaceType.Lan);
    }

    if (Platform.OS === "android") {
      const BT_CONNECT = PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT;
      const BT_SCAN = PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN;

      const permissionsToRequest: Permission[] = [];
      const btConnectGranted = await PermissionsAndroid.check(BT_CONNECT);
      const btScanGranted = await PermissionsAndroid.check(BT_SCAN);

      if (!btConnectGranted) permissionsToRequest.push(BT_CONNECT);
      if (!btScanGranted) permissionsToRequest.push(BT_SCAN);

      if (permissionsToRequest.length > 0) {
        console.log(
          "Kiosk: Requesting Bluetooth permissions:",
          permissionsToRequest
        );
        const statuses =
          await PermissionsAndroid.requestMultiple(permissionsToRequest);
        const allGranted = permissionsToRequest.every(
          (perm) =>
            statuses[perm as Permission] === PermissionsAndroid.RESULTS.GRANTED
        );

        if (
          allGranted &&
          !newInterfaceTypes.includes(InterfaceType.Bluetooth)
        ) {
          newInterfaceTypes.push(InterfaceType.Bluetooth);
        } else if (!allGranted) {
          console.warn(
            "Kiosk: Not all Bluetooth permissions were granted.",
            statuses
          );
        }
      } else if (!newInterfaceTypes.includes(InterfaceType.Bluetooth)) {
        newInterfaceTypes.push(InterfaceType.Bluetooth);
      }

      if (!newInterfaceTypes.includes(InterfaceType.Usb)) {
        newInterfaceTypes.push(InterfaceType.Usb);
      }
    } else if (Platform.OS === "ios") {
      if (!newInterfaceTypes.includes(InterfaceType.Bluetooth)) {
        newInterfaceTypes.push(InterfaceType.Bluetooth);
      }
      // USB for iOS might need MFi or specific setup
      if (!newInterfaceTypes.includes(InterfaceType.Usb)) {
        newInterfaceTypes.push(InterfaceType.Usb);
      }
    }
    console.log("Kiosk: Enabled interface types:", newInterfaceTypes);
    return newInterfaceTypes;
  } catch (error: any) {
    console.error("Kiosk: Error enabling interfaces:", error);
    throw error;
  }
});

// Helper to dispose discovery manager if it exists
const disposeDiscoveryManager = async () => {
  if (discoveryManagerInstance) {
    try {
      await discoveryManagerInstance.stopDiscovery().catch(console.error);
      discoveryManagerInstance = null;
    } catch (error) {
      console.error("Error disposing discovery manager:", error);
    }
  }
};

export const discoverPrintersThunk = createAsyncThunk<
  Printer[],
  { timeout?: number },
  { state: RootState }
>(
  "print/discoverPrinters",
  async ({ timeout = 5000 }, { getState, dispatch }) => {
    try {
      const initialInterfaces = getState().print.availableInterfaces;
      if (initialInterfaces.length === 0) {
        console.warn(
          "Kiosk: No interface types available for discovery. Triggering enableInterfacesThunk first."
        );
        await dispatch(enableInterfacesThunk()).unwrap();
        const updatedInterfaces = getState().print.availableInterfaces;
        if (updatedInterfaces.length === 0) {
          throw new Error(
            "Kiosk: Still no interface types available after attempting to enable."
          );
        }
      }

      const currentInterfaces = getState().print.availableInterfaces;
      if (currentInterfaces.length === 0) {
        throw new Error(
          "Kiosk: No interfaces enabled for discovery even after attempt."
        );
      }

      // Clean up previous discovery manager if exists
      await disposeDiscoveryManager();

      // Create new discovery manager
      discoveryManagerInstance =
        await StarDeviceDiscoveryManagerFactory.create(currentInterfaces);
      dispatch(printSlice.actions.setDiscoveryManagerActive(true));

      return new Promise<Printer[]>((resolve, reject) => {
        const foundPrinters: Printer[] = [];
        const discoveryTimeoutId = setTimeout(() => {
          if (discoveryManagerInstance) {
            discoveryManagerInstance.stopDiscovery().catch(console.error);
          }
          resolve(foundPrinters);
        }, timeout);

        if (discoveryManagerInstance) {
          discoveryManagerInstance.onPrinterFound = (printer: StarPrinter) => {
            const newPrinter: Printer = {
              id: printer.connectionSettings.identifier,
              name: printer.information?.model || "Unknown Printer",
              interfaceType: printer.connectionSettings.interfaceType,
              model: printer.information?.model || "Unknown Model",
              status: "available",
            };
            if (!foundPrinters.some((p) => p.id === newPrinter.id)) {
              foundPrinters.push(newPrinter);
            }
          };

          discoveryManagerInstance.startDiscovery().catch((error) => {
            clearTimeout(discoveryTimeoutId);
            reject(error);
          });
        } else {
          clearTimeout(discoveryTimeoutId);
          reject(new Error("Discovery manager not initialized"));
        }
      });
    } catch (error: any) {
      console.error("Kiosk: Error during printer discovery:", error);
      dispatch(printSlice.actions.setDiscoveryManagerActive(false));
      return []; // Return empty array on error
    }
  }
);

export const stopDiscovery = createAsyncThunk<void, void, { state: RootState }>(
  "print/stopDiscovery",
  async (_, { dispatch }) => {
    await disposeDiscoveryManager();
    dispatch(printSlice.actions.setDiscoveryManagerActive(false));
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
    throw new Error(`Kiosk: Printer with ID ${printerId} not found`);
  }
  return printer;
});

export const printImageThunk = createAsyncThunk<
  void,
  string,
  { state: RootState }
>("print/printImage", async (uri, { getState }) => {
  const { selectedPrinter, printerWidth: imageWidth } = getState().print;
  if (!selectedPrinter) throw new Error("Kiosk: No printer selected");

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
    await printer.close().catch(console.warn);
    await printer.dispose().catch(console.warn);
  }
});

const printSlice = createSlice({
  name: "print",
  initialState,
  reducers: {
    setDiscoveryManagerActive: (state, action: PayloadAction<boolean>) => {
      state.discoveryManagerActive = action.payload;
    },
    clearPrinters: (state) => {
      state.availablePrinters = [];
      state.selectedPrinter = null;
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
    setSelectedPrinter: (state, action: PayloadAction<Printer | null>) => {
      state.selectedPrinter = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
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
      .addCase(stopDiscovery.fulfilled, (state) => {
        state.discoveryManagerActive = false;
      })
      .addCase(selectPrinterThunk.fulfilled, (state, action) => {
        state.selectedPrinter = action.payload;
        state.printerError = null;
      })
      .addCase(selectPrinterThunk.rejected, (state, action) => {
        state.printerError = action.error.message || "Failed to select printer";
        state.selectedPrinter = null;
      })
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
  setDiscoveryManagerActive,
  clearPrinters,
  clearErrors,
  setPrinterWidth,
  setPixelWidth,
  setTextSize,
  setLineSpacing,
  setSelectedPrinter,
} = printSlice.actions;

export default printSlice.reducer;
