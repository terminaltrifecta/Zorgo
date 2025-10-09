import { create } from "zustand";
import {
  Order,
  Printer,
  ReceiptComponent,
  ReceiptTemplate,
} from "@/app/config/interfaces";

import {
  InterfaceType,
  StarConnectionSettings,
  StarDeviceDiscoveryManager,
  StarDeviceDiscoveryManagerFactory,
  StarPrinter,
  StarXpandCommand,
} from "react-native-star-io10";
import { supabase } from "@/app/lib/supabase";
import { Platform } from "react-native";
import ViewShot, { captureRef } from "react-native-view-shot";
import { RefObject } from "react";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

/*
all the print settings and configuration will be stored here. namely, the
printer discovery and lifecycle management will be stored in this file.
*/

export interface PrintState {
  discoveredPrinters: StarPrinter[];
  selectedPrinters: StarPrinter[];
  manager: StarDeviceDiscoveryManager | null;
  status:
  | "uninitialized" // manager is not initialized
  | "initialized"
  | "discovering"
  | "discovered" // printers found but not selected
  | "connected" // ready to print
  | "error" // check error message
  | "printing";
  error: string | null;
  retries: number;
  printerWidth: number;
  printerDPI: number; // Printer DPI for better scaling
  paperWidthMM: number; // Paper width in millimeters

  receiptRef: RefObject<ViewShot> | null;
  receiptComponents: ReceiptComponent[];
  receiptTemplates: ReceiptTemplate[];
  receiptReady: boolean;

  getReceiptComponents: () => Promise<void>;
  getReceiptTemplates: () => Promise<void>;
  initializePrinters: () => Promise<void>;
  initializeReceipts: () => Promise<void>;
  discoverPrinters: () => Promise<void>;
  initializeManager: () => Promise<void>;
  captureReceipt: () => Promise<string | undefined>;
  printReceipt: () => Promise<void>;
  setReceiptReady: (ready: boolean) => void;

  getDiscoveredPrinters: () => Printer[];
  getSelectedPrinters: () => Printer[];
  getRetries: () => number;
  getPrinterWidth: () => number;
  scaleFactor: number;

  orderInQuestion: Order | null;


  setReceiptRef: (ref: RefObject<ViewShot>) => void;
  setOrderInQuestion: (order: Order) => void;
  getOrderInQuestion: () => Order | null;
  setPrinterWidth: (width: number) => void;
  getPrinterDPI: () => number;
  getPaperWidthMM: () => number;
  setPrinterDPI: (dpi: number) => void;
  setPaperWidthMM: (widthMM: number) => void;

  setScaleFactor: (scaleFactor: number) => void;
  getScaleFactor: () => number;
}

const initialState: PrintState = {
  discoveredPrinters: [],
  selectedPrinters: [],
  manager: null,
  status: "uninitialized",
  error: null,
  retries: 0,

  printerWidth: 160, // Default to 640px for better thermal printer quality (200 DPI for 80mm paper)
  printerDPI: 300, // Default thermal printer DPI
  paperWidthMM: 20, // Default 80mm thermal paper width
  scaleFactor: 0.8,

  receiptRef: null,
  receiptComponents: [],
  receiptTemplates: [],
  receiptReady: false,

  orderInQuestion: null,

  getReceiptComponents: async () => { },
  getReceiptTemplates: async () => { },
  initializePrinters: async () => { },
  initializeReceipts: async () => { },
  discoverPrinters: async () => { },
  initializeManager: async () => { },
  captureReceipt: async () => "",
  printReceipt: async () => { },

  getDiscoveredPrinters: () => [],
  getSelectedPrinters: () => [],
  getRetries: () => 0,
  getPrinterWidth: () => initialState.printerWidth,
  getPrinterDPI: () => initialState.printerDPI,
  getPaperWidthMM: () => initialState.paperWidthMM,

  setReceiptRef: (ref: RefObject<ViewShot>) => { },
  setOrderInQuestion: (order: Order) => { },
  setReceiptReady: (ready: boolean) => { },
  getOrderInQuestion: () => null,
  setPrinterWidth: (width: number) => { },
  setPrinterDPI: (dpi: number) => { },
  setPaperWidthMM: (widthMM: number) => { },
  setScaleFactor: (scaleFactor: number) => { },
  getScaleFactor: () => initialState.scaleFactor,
};

// keep all interfaces selected by default

const discoveryTimeout = 10000;

const usePrintStore = create<PrintState>()(persist((set, get) => ({

  ...initialState,

  scaleFactor: initialState.scaleFactor,

  initializeManager: async () => {
    set({ status: "uninitialized" });
    const selectedInterfaces: InterfaceType[] = [
      InterfaceType.Lan,
      InterfaceType.Usb,
      InterfaceType.Bluetooth,
    ];
    try {
      const newManager =
        (await StarDeviceDiscoveryManagerFactory.create(selectedInterfaces));
      set({ manager: newManager });
      set({ status: "initialized" });

      newManager.discoveryTime = discoveryTimeout;
      newManager.onPrinterFound = (printer: StarPrinter) => {
        set({ discoveredPrinters: [...get().discoveredPrinters, printer] });
        set({ status: "discovered" });
      };

      get().discoverPrinters();


    } catch (error) {
      console.error("Error initializing manager:", error);
      set({ status: "error", error: error as string });
      throw new Error(error as string);

    }

  },



  // gets components + templates associated with franchise
  initializeReceipts: async () => {
    const franchise_id = 1; // TODO: get franchise_id from user;

    try {
      console.log("fetching receipt components");
      const { data, error } = await supabase
        .from("receipt_components")
        .select("*");
      if (error) throw error;

      console.log("Successfully fetched receipt components:", data?.length || 0);
      set({ receiptComponents: data || [] });
    } catch (error) {
      console.error("Exception fetching receipt components:", error);
      set({ receiptComponents: [], error: `Failed to fetch receipt components: ${error}` });
    }

    try {
      console.log("Fetching receipt templates for franchise_id:", franchise_id);
      const { data, error } = await supabase
        .schema('staging')
        .from("receipt_templates")
        .select("*, receipt_layout(layout_id, template_id, component_id, display_order, properties)")
        .eq("franchise_id", franchise_id);

      if (error) throw error;

      console.log("Successfully fetched receipt templates:", data?.length || 0, "templates");
      console.log("Template data:", data);

      if (!data || data.length === 0) {
        console.warn("No receipt templates found for franchise_id:", franchise_id);
        set({ receiptTemplates: [], error: `No receipt templates found for franchise_id: ${franchise_id}` });
        return;
      }

      // Check if templates have receipt_layout data
      data.forEach((template, index) => {
        console.log(`Template ${index}:`, template);
        console.log(`Template ${index} has receipt_layout:`, !!template.receipt_layout);
        console.log(`Template ${index} receipt_layout length:`, template.receipt_layout?.length || 0);
      });

      set({ receiptTemplates: data });
    } catch (error) {
      console.error("Exception fetching receipt templates:", error);
      set({ receiptTemplates: [], error: `Failed to fetch receipt templates: ${error}` });
    }
  },

  // this function finds and stores printers
  discoverPrinters: async () => {
    try {
      const manager = get().manager;
      if (!manager) {
        throw new Error("Manager not initialized");
      }
      set({ status: "discovering" });
      await manager.startDiscovery();


      setTimeout(async () => {
        await manager.stopDiscovery();
        if (get().discoveredPrinters.length > 0) {
          set({ status: "discovered" });
          set({ selectedPrinters: get().discoveredPrinters });
        } else {
          set({ status: "error", error: "No printers found" });
        }
      }, discoveryTimeout);
    } catch (error) {
      set({ status: "error", error: error as string });
      throw new Error(error as string);
    } finally {
    }
  },

  // captures receipt, returns the uri
  captureReceipt: async () => {
    const receiptRef = get().receiptRef;
    if (!receiptRef) {
      set({ error: "ERROR CRASH RECEIPT NOT INITIALIZED" });
      throw new Error("Receipt ref not initialized");
    }

    if (!receiptRef.current) {
      set({ error: "Receipt ref current is null" });
      throw new Error("Receipt ref current is null");
    }

    console.log("=== CAPTURE RECEIPT DEBUG ===");
    console.log("Receipt ref exists:", !!receiptRef.current);
    console.log("Platform:", Platform.OS, Platform.Version);

    // Wait for the receipt component to signal it's ready
    const maxWaitTime = 10000; // 10 seconds max wait
    const checkInterval = 200; // Check every 200ms
    let waitedTime = 0;

    while (!get().receiptReady && waitedTime < maxWaitTime) {
      console.log("Waiting for receipt to be ready...");
      await new Promise(resolve => setTimeout(resolve, checkInterval));
      waitedTime += checkInterval;
    }

    if (!get().receiptReady) {
      console.warn("Receipt not ready after waiting, proceeding anyway...");
    } else {
      console.log("Receipt is ready for capture");
    }

    // Additional wait for rendering to complete
    await new Promise(resolve => setTimeout(resolve, 500));

    const maxAttempts = 5;
    const baseDelay = 1000; // Start with 1 second delay

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        console.log(`Capture attempt ${attempt}/${maxAttempts}`);

        set({ error: `capturing ref - attempt ${attempt}` });

        // Add hardware-specific options for better compatibility
        const captureOptions: any = {
          format: "jpg",
          quality: 0.9,
          result: "tmpfile",
          // Note: width and hardware options are now set in ViewShot component
        };

        // Platform-specific options
        if (Platform.OS === 'android') {
          captureOptions.android = {
            delay: baseDelay * attempt, // Increase delay with each attempt
          };
        }

        console.log("Capture options:", captureOptions);

        const uri = await captureRef(receiptRef.current, captureOptions);

        if (!uri || uri.length === 0) {
          throw new Error("Captured URI is empty");
        }

        console.log("CAPTURE SUCCESS:", uri, "on attempt", attempt);
        set({ error: null });
        return uri;

      } catch (error) {
        console.error(`ViewShot capture failed on attempt ${attempt}:`, error);

        if (attempt === maxAttempts) {
          set({ error: `ViewShot capture failed after ${maxAttempts} attempts: ${error}` });
          throw error;
        }

        // Wait longer between attempts, especially on hardware
        const delayTime = baseDelay * Math.pow(2, attempt - 1); // Exponential backoff
        console.log(`Waiting ${delayTime}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, delayTime));
      }
    }
  },

  // print receipt
  printReceipt: async () => {
    // Skip print operations on web platform
    if (Platform.OS === "web") {
      console.log("Web platform detected, skipping print operation");
      return;
    }

    set({ status: "printing", error: null });
    console.log("receipt ref", get().receiptRef);

    set({ error: "getting ref" });

    // Capture receipt with built-in retry logic
    const uri = await get().captureReceipt();
    set({ error: "captured ref" });

    const selectedPrinter = get().selectedPrinters[0];
    set({ error: "got selected printer " + selectedPrinter.connectionSettings.identifier });

    set({ error: "creating settings object" });

    const settings = new StarConnectionSettings();

    settings.interfaceType = selectedPrinter.connectionSettings.interfaceType;
    settings.identifier = selectedPrinter.connectionSettings.identifier;


    set({ error: "created settings object" + settings.interfaceType + " " + settings.identifier });


    set({ error: "creating settings object" });

    // Calculate the actual pixel width based on DPI and paper width
    const dpi = get().printerDPI;
    const paperWidthMM = get().paperWidthMM;
    const calculatedWidth = Math.round((paperWidthMM / 25.4) * dpi);

    console.log(`Printer settings: DPI=${dpi}, Paper=${paperWidthMM}mm, Calculated width=${calculatedWidth}px`);

    const imageParam = new StarXpandCommand.Printer.ImageParameter(
      uri || "",
      calculatedWidth // Use calculated width based on actual printer specs
    );

    // Configure image parameter for better thermal printing
    imageParam.setEffectDiffusion(true); // Enable dithering for better thermal print quality

    set({ error: "creating printer object" });
    const printer = new StarPrinter(settings);
    try {
      await printer.open();
      set({ error: "opened printer" });
      const builder = new StarXpandCommand.StarXpandCommandBuilder();
      builder.addDocument(
        new StarXpandCommand.DocumentBuilder().addPrinter(
          new StarXpandCommand.PrinterBuilder()
            .styleAlignment(StarXpandCommand.Printer.Alignment.Center) // Center align the receipt
            .actionPrintImage(imageParam)
            .actionFeedLine(2) // Minimal feed lines before cutting
            .actionCut(StarXpandCommand.Printer.CutType.Partial)
        )
      );
      set({ error: "created builder" });
      const commands = await builder.getCommands();
      set({ error: "got commands" });
      await printer.print(commands);
      set({ error: "printed" });
    }
    catch (error) {
      set({ status: "error", error: "problem printing" + error as string });
      throw new Error(error as string);
    }
    finally {
      set({ error: "closing printer" });
      await printer.close().catch((closeError) => {
        console.warn("Failed to close printer connection:", closeError);
        set({ status: "error", error: "problem closing printer" + closeError as string });
      });
      set({ error: "disposed printer" });
      await printer.dispose().catch((disposeError) => {
        console.warn("Failed to dispose printer object:", disposeError);
        set({ status: "error", error: "problem disposing printer" + disposeError as string });
      });
      set({ error: "disposed printer" });
    }
  },
  // local state setters/getters
  setReceiptRef: (ref: RefObject<ViewShot>) => {
    set({ receiptRef: ref });
  },
  setOrderInQuestion: (order: Order) => {
    set({ orderInQuestion: order });
  },
  setReceiptReady: (ready: boolean) => {
    set({ receiptReady: ready });
  },
  getOrderInQuestion: () => {
    return get().orderInQuestion;
  },
  setPrinterWidth: (width: number) => {
    set({ printerWidth: width });
  },
  getPrinterDPI: () => {
    return get().printerDPI;
  },
  getPaperWidthMM: () => {
    return get().paperWidthMM;
  },
  setPrinterDPI: (dpi: number) => {
    set({ printerDPI: dpi });
  },
  setPaperWidthMM: (widthMM: number) => {
    set({ paperWidthMM: widthMM });
  },
  setScaleFactor: (scaleFactor: number) => {
    set({ scaleFactor: scaleFactor });
  },
  getScaleFactor: () => {
    return get().scaleFactor;
  },
}), {
  name: "printer",
  storage: createJSONStorage(() => AsyncStorage
  ),
  partialize: (state) => {
    return {
      printerWidth: state.printerWidth,
      printerDPI: state.printerDPI,
      paperWidthMM: state.paperWidthMM,
      scaleFactor: state.scaleFactor,
    };
  }
}));

export default usePrintStore;
export const setOrderInQuestion = (order: Order) => {
  usePrintStore.getState().setOrderInQuestion(order);
};
export const useGetOrderInQuestion = () => {
  return usePrintStore((state) => state.orderInQuestion);
};

export const useGetStatus = () => {
  return usePrintStore((state) => state.status);
};
export const useGetPrinters = () => {
  return usePrintStore((state) => state.discoveredPrinters);
};
export const useGetSelectedPrinters = () => {
  return usePrintStore((state) => state.selectedPrinters);
};
export const useGetManager = () => {
  return usePrintStore((state) => state.manager);
};
export const useGetError = () => {
  return usePrintStore((state) => state.error);
};
export const initializeManager = () => {
  usePrintStore.getState().initializeManager();
};
export const discoverPrinters = () => {
  usePrintStore.getState().discoverPrinters();
};
export const printReceipt = () => {
  usePrintStore.getState().printReceipt();
};
export const initializeReceipts = () => {
  usePrintStore.getState().initializeReceipts();
};
export const useGetReceiptTemplates = () => {
  return usePrintStore((state) => state.receiptTemplates);
};
export const useGetReceiptComponents = () => {
  return usePrintStore((state) => state.receiptComponents);
};
export const useGetReceiptRef = () => {
  return usePrintStore((state) => state.receiptRef);
};
export const useGetPrinterWidth = () => {
  return usePrintStore((state) => state.printerWidth);
};
export const useSetPrinterWidth = (width: number) => {
  usePrintStore.getState().setPrinterWidth(width);
};
export const useGetPrinterDPI = () => {
  return usePrintStore((state) => state.printerDPI);
};
export const useGetPaperWidthMM = () => {
  return usePrintStore((state) => state.paperWidthMM);
};
export const useSetPrinterDPI = (dpi: number) => {
  usePrintStore.getState().setPrinterDPI(dpi);
};
export const useSetPaperWidthMM = (widthMM: number) => {
  usePrintStore.getState().setPaperWidthMM(widthMM);
};
export const useSetScaleFactor = (scaleFactor: number) => {
  usePrintStore.getState().setScaleFactor(scaleFactor);
};
export const useGetScaleFactor = () => {
  return usePrintStore((state) => state.scaleFactor);
};