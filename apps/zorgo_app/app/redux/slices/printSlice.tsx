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

// Add a thunk to restore printer selection from persisted state
export const restoreSelectedPrinterThunk = createAsyncThunk<
  void,
  void,
  { state: RootState }
>("print/restoreSelectedPrinter", async (_, { getState, dispatch }) => {
  try {
    const { selectedPrinter, availablePrinters } = (getState() as RootState).print;
    
    // If we have a selected printer from persisted state but no available printers,
    // try to discover printers first
    if (selectedPrinter && availablePrinters.length === 0) {
      console.log("Restoring printer selection, discovering printers first");
      await dispatch(enableInterfacesThunk()).unwrap();
      await dispatch(discoverPrintersThunk({ timeout: 5000 })).unwrap();
      
      // Check if the previously selected printer is still available
      const updatedState = (getState() as RootState).print;
      const printerStillAvailable = updatedState.availablePrinters.find(
        (p) => p.id === selectedPrinter.id
      );
      
      if (printerStillAvailable) {
        console.log("Previously selected printer is still available:", selectedPrinter.name);
        dispatch(selectPrinterThunk(selectedPrinter.id));
      } else {
        console.log("Previously selected printer is no longer available, selecting first available");
        if (updatedState.availablePrinters.length > 0) {
          dispatch(selectPrinterThunk(updatedState.availablePrinters[0].id));
        }
      }
    } else if (selectedPrinter) {
      console.log("Restored selected printer from persisted state:", selectedPrinter.name);
    }
  } catch (error) {
    console.error("Error restoring printer selection:", error);
  }
});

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

  const printer = availablePrinters.find((p) => p.id === printerId);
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
