import { create } from "zustand";
import {
  Order,
  Printer,
  ReceiptComponent,
  ReceiptTemplate,
} from "../interfaces";

// Import star-io10 types conditionally
type InterfaceType = any;
type StarConnectionSettings = any;
type StarDeviceDiscoveryManager = any;
type StarDeviceDiscoveryManagerFactory = any;
type StarPrinter = any;
type StarXpandCommand = any;

let InterfaceTypeEnum: any;
let StarConnectionSettingsClass: any;
let StarDeviceDiscoveryManagerFactoryClass: any;
let StarPrinterClass: any;
let StarXpandCommandClass: any;

try {
  const starIO = require("react-native-star-io10");
  InterfaceTypeEnum = starIO.InterfaceType;
  StarConnectionSettingsClass = starIO.StarConnectionSettings;
  StarDeviceDiscoveryManagerFactoryClass = starIO.StarDeviceDiscoveryManagerFactory;
  StarPrinterClass = starIO.StarPrinter;
  StarXpandCommandClass = starIO.StarXpandCommand;
} catch (e) {
  // Star IO10 not installed - printing features will not work
  console.warn("react-native-star-io10 not installed. Printing features disabled.");
}

import { supabase } from "../lib/supabase";
import { Platform, InteractionManager } from "react-native";
import ViewShot, { captureRef } from "react-native-view-shot";
import { RefObject } from "react";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

/*
all the print settings and configuration will be stored here. namely, the
printer discovery and lifecycle management will be stored in this file.

do NOT change anything in this file unless you can test your changes
with a printer

made with <3 from gio and casey :)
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

  printerDPI: number;// printer dots per inch

  receiptRef: RefObject<ViewShot> | null; // viewshot of receipt component
  receiptComponents: ReceiptComponent[]; // all the parts available to render on the receipt
  receiptTemplates: ReceiptTemplate[]; // all the templates available to render on the receipt
  receiptReady: boolean;
  orderInQuestion: Order | null; // order that renders on receipt component
  printJobQueue: Order[] // queue of orders to print

  initializeReceipts: () => Promise<void>; // initialize the receipt components and templates
  initializePrinters: () => Promise<void>;
  initializeManager: () => Promise<void>;
  processPrintQueue: () => Promise<void>;

  discoverPrinters: () => Promise<void>;
  captureReceipt: () => Promise<string | undefined>;
  printReceipt: () => Promise<void>;

  // getters
  getReceiptComponents: () => Promise<void>;
  getReceiptTemplates: () => Promise<void>;
  getDiscoveredPrinters: () => Printer[];
  getSelectedPrinters: () => Printer[];
  getRetries: () => number;

  // setters
  setReceiptReady: (ready: boolean) => void;
  setReceiptRef: (ref: RefObject<ViewShot>) => void;
  setOrderInQuestion: (order: Order) => void;
  getOrderInQuestion: () => Order | null;
  getPrinterDPI: () => number;
  setPrinterDPI: (dpi: number) => void;

  selectedInterfaces: InterfaceType[];
  discoveryTimeout: number;
  setAddToPrintQueue: (order: Order) => void;
}

const initialState: PrintState = {
  discoveredPrinters: [],
  selectedPrinters: [],
  manager: null,
  status: "uninitialized",
  selectedInterfaces: [
    InterfaceTypeEnum?.Lan,
    InterfaceTypeEnum?.Usb,
    InterfaceTypeEnum?.Bluetooth,
  ].filter(Boolean),
  error: null,
  retries: 0,
  discoveryTimeout: 10000,

  // these settings worked best on amigos 17 mile printer
  printerDPI: 300,

  receiptRef: null,
  receiptComponents: [],
  receiptTemplates: [],
  receiptReady: false,
  orderInQuestion: null,
  printJobQueue: [],

  initializeReceipts: async () => { },
  initializePrinters: async () => { },
  initializeManager: async () => { },
  processPrintQueue: async () => { },

  discoverPrinters: async () => { },
  captureReceipt: async () => "",
  printReceipt: async () => { },

  getReceiptComponents: async () => { },
  getReceiptTemplates: async () => { },
  getDiscoveredPrinters: () => [],
  getSelectedPrinters: () => [],
  getRetries: () => 0,
  getPrinterDPI: () => initialState.printerDPI,
  getOrderInQuestion: () => null,

  setReceiptRef: (ref: RefObject<ViewShot>) => { },
  setOrderInQuestion: (order: Order) => { },
  setReceiptReady: (ready: boolean) => { },
  setPrinterDPI: (dpi: number) => { },
  setAddToPrintQueue: (order: Order) => { },
};


const usePrintStore = create<PrintState>()(persist((set, get) => ({
  ...initialState,

  // starts the manager which discovers and connects
  // to star peripherals
  initializeManager: async () => {
    set({ status: "uninitialized" });
    try {
      if (!StarDeviceDiscoveryManagerFactoryClass) {
        throw new Error("Star printer library not available");
      }
      const newManager =
        (await StarDeviceDiscoveryManagerFactoryClass.create(get().selectedInterfaces));

      set({ manager: newManager });
      set({ status: "initialized" });

      newManager.discoveryTime = get().discoveryTimeout;
      newManager.onPrinterFound = (printer: StarPrinter) => {
        set({ discoveredPrinters: [...get().discoveredPrinters, printer] });
        set({ status: "discovered" });
      };

      get().discoverPrinters();

    } catch (error) {
      set({ status: "error", error: error as string });
      throw new Error(error as string);
    }
  },

  // initializes the receipt components and templates
  initializeReceipts: async () => {
    const franchise_id = 1; // TODO: get franchise_id from user;

    try {
      const { data, error } = await supabase
        .from("receipt_components")
        .select("*");

      if (error) throw error;

      set({ receiptComponents: data || [] });

    } catch (error) {
      set({ receiptComponents: [], error: `Failed to fetch receipt components: ${error}` });
    }

    try {
      const { data, error } = await supabase
        .from("receipt_templates")
        .select("*, receipt_layout(layout_id, template_id, component_id, display_order, properties)")
        .eq("franchise_id", franchise_id);

      if (error) throw error;


      if (!data || data.length === 0) {
        set({ receiptTemplates: [], error: `No receipt templates found for franchise_id: ${franchise_id}` });
        return;
      }

      set({ receiptTemplates: data });
    } catch (error) {
      set({ receiptTemplates: [], error: `Failed to fetch receipt templates: ${error}` });
    }
  },

  discoverPrinters: async () => {
    try {

      const manager = get().manager;

      if (!manager) {
        throw new Error("Manager not initialized");
      }

      await manager.startDiscovery();

      set({ status: "discovering" });


      // stop discovery after timeout
      setTimeout(async () => {
        await manager.stopDiscovery();
        if (get().discoveredPrinters.length > 0) {
          set({ status: "discovered" });
          set({ selectedPrinters: get().discoveredPrinters });
        } else {
          set({ status: "error", error: "No printers found" });
        }
      }, get().discoveryTimeout);

    } catch (error) {
      set({ status: "error", error: error as string });
      throw new Error(error as string);
    }
  },

  captureReceipt: async () => {
    const checkInterval = 200; // ms
    const refMaxWaitTime = 15000; // 15s to allow mount and ref assignment
    const readyMaxWaitTime = 20000; // 20s to allow complex receipts to render

    // 1) Wait for receiptRef to be initialized and current to be available
    let waitedTime = 0;
    while ((!get().receiptRef || !get().receiptRef?.current) && waitedTime < refMaxWaitTime) {
      await new Promise(resolve => setTimeout(resolve, checkInterval));
      waitedTime += checkInterval;
    }

    const receiptRef = get().receiptRef;
    if (!receiptRef || !receiptRef.current) {
      set({ error: "Receipt ref not initialized or current is null" });
      throw new Error("Receipt ref not initialized or current is null");
    }

    // 2) Wait for UI to signal readiness
    waitedTime = 0;
    while (!get().receiptReady && waitedTime < readyMaxWaitTime) {
      await new Promise(resolve => setTimeout(resolve, checkInterval));
      waitedTime += checkInterval;
    }

    if (!get().receiptReady) {
      // proceed but record that UI didn't mark ready in time (avoid mutating store error here)
      console.warn("Receipt not marked ready; proceeding with best-effort capture");
    }

    // Small settle delay for layout stabilizing
    await new Promise(resolve => setTimeout(resolve, 500));

    // 3) Repeatedly attempt capture until success or overall timeout
    const overallTimeoutMs = 30000; // 30s budget for capture attempts
    const startTime = Date.now();
    let attempt = 0;
    let lastError: unknown = null;
    let refNullCount = 0;

    while (Date.now() - startTime < overallTimeoutMs) {
      attempt += 1;
      try {
        // Ensure we still have a live ref each attempt; if missing, wait and retry
        const liveRef = get().receiptRef?.current;
        if (!liveRef) {
          refNullCount += 1;
          lastError = `receipt ref became null during capture loop (occurrence ${refNullCount})`;
          // Use shorter delay for temporary null refs during React updates
          await new Promise(resolve => setTimeout(resolve, 200));
          continue;
        }

        const captureOptions: any = {
          format: "jpg",
          quality: 0.9,
          result: "tmpfile",
        };

        if (Platform.OS === 'android') {
          captureOptions.android = {
            // escalate delay slightly per attempt to give ViewShot time to stabilize
            delay: 150 * attempt,
          };
        }

        // Allow one frame and any pending interactions to complete before capture
        await new Promise(resolve => requestAnimationFrame(resolve));
        if (Platform.OS !== 'web') {
          await new Promise<void>(resolve => InteractionManager.runAfterInteractions(() => resolve()));
        }

        const uri = await captureRef(liveRef, captureOptions);
        if (uri && uri.length > 0) {
          set({ error: null });
          return uri;
        }

        lastError = "captured uri is empty";
      } catch (error) {
        lastError = error;
      }

      // backoff before next attempt (cap the wait so we try frequently enough)
      const delayTime = Math.min(1000 * Math.pow(1.4, attempt - 1), 5000);
      await new Promise(resolve => setTimeout(resolve, delayTime));
    }

    set({ error: `ViewShot capture failed after ${attempt} attempts: ${String(lastError)}` });
    throw new Error(`ViewShot capture failed after ${attempt} attempts: ${String(lastError)}`);
  },

  // process the print job queue FIFO; waits for successful print before moving on
  processPrintQueue: async () => {
    // prevent concurrent processors
    if (get().status === "printing") {
      console.log("⏸️ Print queue already processing, skipping");
      return;
    }

    const currentQueue = get().printJobQueue;
    if (currentQueue.length === 0) {
      console.log("📭 Print queue is empty");
      return;
    }

    console.log(`🖨️ Starting print queue processing with ${currentQueue.length} orders`);
    set({ status: "printing" });

    while (get().printJobQueue.length > 0) {
      const queue = get().printJobQueue;
      const currentOrder = queue[0];

      console.log(`🖨️ Processing order ${currentOrder.order_id} (${queue.length} remaining)`);

      // set the receipt to render the current order and wait for UI to mark ready
      set({ orderInQuestion: currentOrder, receiptReady: false });

      // wait time to prevent capture being null
      await new Promise(resolve => setTimeout(resolve, 300));

      try {
        await get().printReceipt();

        console.log(`✅ Successfully printed order ${currentOrder.order_id}`);

        // Remove the successfully printed order from queue
        set((state) => ({
          printJobQueue: state.printJobQueue.slice(1)
        }));

      } catch (error) {
        console.error(`❌ Print failed for order ${currentOrder.order_id}:`, error);
        // keep the failing job at the head; exit processing so it can be retried later
        set({ status: "error", error: `Print failed for order ${currentOrder.order_id}: ${error}` });
        return;
      }
    }

    console.log("✅ Finished printing all queued jobs");
    // finished printing all queued jobs
    set({ status: get().discoveredPrinters.length > 0 ? "discovered" : "initialized" });
  },

  printReceipt: async () => {

    if (Platform.OS === "web") {
      return;
    }

    const uri = await get().captureReceipt();
    const selectedPrinter = get().selectedPrinters[0];

    if (!StarConnectionSettingsClass || !StarPrinterClass || !StarXpandCommandClass) {
      throw new Error("Star printer library not available");
    }

    const settings = new StarConnectionSettingsClass();

    settings.interfaceType = selectedPrinter.connectionSettings.interfaceType;
    settings.identifier = selectedPrinter.connectionSettings.identifier;

    const dpi = get().printerDPI;
    const imageWidthDots = Math.round(2.83464566929 * dpi);

    /*
    i found that the optimal formula is the ratio
    maximumPrinterWidth / 25.4
    25.4 are the millimeters in an inch

    this will be dynamically calculated once we put together a
    library of the star printers and their max print widths
    */


    const imageParam = new StarXpandCommandClass.Printer.ImageParameter(
      uri || "",
      imageWidthDots
    );

    imageParam.setEffectDiffusion(true);

    const printer = new StarPrinterClass(settings);
    let printError: any = null;

    try {
      await printer.open();
      const builder = new StarXpandCommandClass.StarXpandCommandBuilder();
      builder.addDocument(
        new StarXpandCommandClass.DocumentBuilder().addPrinter(
          new StarXpandCommandClass.PrinterBuilder()
            .styleAlignment(StarXpandCommandClass.Printer.Alignment.Center)
            .actionPrintImage(imageParam)
            .actionFeedLine(2)
            .actionCut(StarXpandCommandClass.Printer.CutType.Partial)
        )
      );
      const commands = await builder.getCommands();
      await printer.print(commands);
    }
    catch (error) {
      printError = error;
      set({ status: "error", error: "problem printing: " + error });
    }
    finally {
      // Clean up printer resources
      try {
        await printer.close();
      } catch (closeError: any) {
        console.warn("Failed to close printer connection:", closeError);
        // Don't overwrite print error if one exists
        if (!printError) {
          printError = new Error("Failed to close printer: " + closeError);
        }
      }

      try {
        await printer.dispose();
      } catch (disposeError: any) {
        console.warn("Failed to dispose printer object:", disposeError);
        // Don't overwrite existing errors
        if (!printError) {
          printError = new Error("Failed to dispose printer: " + disposeError);
        }
      }

      // If any error occurred, throw it to trigger retry logic
      if (printError) {
        throw printError;
      }
    }
  },

  // enqueue an order and start processing if not already printing
  setAddToPrintQueue: (order: Order) => {
    const currentQueue = get().printJobQueue;

    // Check if order is already in the queue (prevent duplicates)
    const isDuplicate = currentQueue.some(o => o.order_id === order.order_id);

    if (isDuplicate) {
      console.log(`⚠️ Order ${order.order_id} already in print queue, skipping`);
      return;
    }

    console.log(`➕ Adding order ${order.order_id} to print queue`);
    const updatedQueue = [...currentQueue, order];
    set({ printJobQueue: updatedQueue });

    // trigger processing if idle
    if (get().status !== "printing") {
      console.log(`🚀 Triggering print queue processing`);
      // fire and forget; internal guard prevents reentry
      void get().processPrintQueue();
    }
  },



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
  getPrinterDPI: () => {
    return get().printerDPI;
  },
  setPrinterDPI: (dpi: number) => {
    set({ printerDPI: dpi });
  },
}), {
  name: "printer",
  storage: createJSONStorage(() => AsyncStorage
  ),
  partialize: (state) => {
    return {
      printerDPI: state.printerDPI,
    };
  }
}));


// Export functions and hooks
const setOrderInQuestion = (order: Order) => {
  usePrintStore.getState().setOrderInQuestion(order);
};
const useGetOrderInQuestion = () => {
  return usePrintStore((state) => state.orderInQuestion);
};
const useGetStatus = () => {
  return usePrintStore((state) => state.status);
};
const useGetPrinters = () => {
  return usePrintStore((state) => state.discoveredPrinters);
};
const useGetSelectedPrinters = () => {
  return usePrintStore((state) => state.selectedPrinters);
};
const useGetManager = () => {
  return usePrintStore((state) => state.manager);
};
const useGetError = () => {
  return usePrintStore((state) => state.error);
};
const initializeManager = () => {
  usePrintStore.getState().initializeManager();
};
const discoverPrinters = () => {
  usePrintStore.getState().discoverPrinters();
};
const printReceipt = () => {
  usePrintStore.getState().printReceipt();
};
const initializeReceipts = () => {
  usePrintStore.getState().initializeReceipts();
};
const useGetReceiptTemplates = () => {
  return usePrintStore((state) => state.receiptTemplates);
};
const useGetReceiptComponents = () => {
  return usePrintStore((state) => state.receiptComponents);
};
const useGetReceiptRef = () => {
  return usePrintStore((state) => state.receiptRef);
};
const useGetPrinterDPI = () => {
  return usePrintStore((state) => state.printerDPI);
};
const useSetPrinterDPI = (dpi: number) => {
  usePrintStore.getState().setPrinterDPI(dpi);
};
const setReceiptReady = (ready: boolean) => {
  usePrintStore.getState().setReceiptReady(ready);
};
const addToPrintQueue = (order: Order) => {
  usePrintStore.getState().setAddToPrintQueue(order);
};

export {
  setOrderInQuestion,
  useGetOrderInQuestion,
  useGetStatus,
  useGetPrinters,
  useGetSelectedPrinters,
  useGetManager,
  useGetError,
  initializeManager,
  discoverPrinters,
  printReceipt,
  initializeReceipts,
  useGetReceiptTemplates,
  useGetReceiptComponents,
  useGetReceiptRef,
  useGetPrinterDPI,
  useSetPrinterDPI,
  setReceiptReady,
  addToPrintQueue,
};

export default usePrintStore;

// Auto-start queue processing when the queue becomes non-empty and not already printing
usePrintStore.subscribe((state, prevState) => {
  const prevLen = prevState?.printJobQueue?.length ?? 0;
  const currLen = state.printJobQueue.length;
  if (prevLen === 0 && currLen > 0 && state.status !== "printing") {
    void usePrintStore.getState().processPrintQueue();
  }
});