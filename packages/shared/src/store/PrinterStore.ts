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
import { Platform } from "react-native";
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

  printerWidth: number; // width of printer in unknown unit, can be used for first-time setup of pos for alignment
  printerDPI: number;// printer dots per inch
  paperWidthMM: number; // allegedly printer width in millimeters
  scaleFactor: number; // factor to scale the receipt component to fit. can also beu sed for alignment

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
  getPrinterWidth: () => number;

  // setters
  setReceiptReady: (ready: boolean) => void;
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
  printerWidth: 160,
  printerDPI: 300,
  paperWidthMM: 20,
  scaleFactor: 0.8,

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
  getPrinterWidth: () => initialState.printerWidth,
  getPrinterDPI: () => initialState.printerDPI,
  getPaperWidthMM: () => initialState.paperWidthMM,
  getOrderInQuestion: () => null,
  getScaleFactor: () => initialState.scaleFactor,

  setReceiptRef: (ref: RefObject<ViewShot>) => { },
  setOrderInQuestion: (order: Order) => { },
  setReceiptReady: (ready: boolean) => { },
  setPrinterWidth: (width: number) => { },
  setPrinterDPI: (dpi: number) => { },
  setPaperWidthMM: (widthMM: number) => { },
  setScaleFactor: (scaleFactor: number) => { },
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
        .schema('staging')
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
    const receiptRef = get().receiptRef;
    const maxWaitTime = 10000; // 10 seconds max wait
    const checkInterval = 200; // check every 200ms
    let waitedTime = 0;

    if (!receiptRef) {
      set({ error: "no receipt ref" });
      throw new Error("Receipt ref not initialized");
    }
    else if (!receiptRef.current) {
      set({ error: "Receipt ref current is null" });
      throw new Error("Receipt ref current is null");
    }

    // all the code under this is because
    // the receipt takes different amounts of
    // time to render on different devices

    while (!get().receiptReady && waitedTime < maxWaitTime) {
      await new Promise(resolve => setTimeout(resolve, checkInterval));
      waitedTime += checkInterval;
    }

    if (!get().receiptReady) {
      set({ error: "receipt not ready" });
    }

    await new Promise(resolve => setTimeout(resolve, 500));

    const maxAttempts = 5;
    const baseDelay = 200;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        set({ error: `capturing ref - attempt ${attempt}` });

        const captureOptions: any = {
          format: "jpg",
          quality: 0.9,
          result: "tmpfile",
        };

        if (Platform.OS === 'android') {
          captureOptions.android = {
            delay: baseDelay * attempt,
          };
        }

        const uri = await captureRef(receiptRef.current, captureOptions);

        if (!uri || uri.length === 0) {
          set({ error: "captured uri is empty" });
        }

        set({ error: null });
        return uri;

      } catch (error) {
        if (attempt === maxAttempts) {
          set({ error: `ViewShot capture failed after ${maxAttempts} attempts: ${error}` });
        }
        const delayTime = baseDelay * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delayTime));
      }
    }
  },

  // process the print job queue FIFO; waits for successful print before moving on
  processPrintQueue: async () => {
    // prevent concurrent processors
    if (get().status === "printing") {
      return;
    }

    if (get().printJobQueue.length === 0) {
      return;
    }

    set({ status: "printing" });

    while (get().printJobQueue.length > 0) {
      const currentOrder = get().printJobQueue[0];

      // set the receipt to render the current order and wait for UI to mark ready
      set({ orderInQuestion: currentOrder, receiptReady: false });

      try {
        await get().printReceipt();

        const remainingQueue = get().printJobQueue.slice(1);
        set({ printJobQueue: remainingQueue });

      } catch (error) {
        // keep the failing job at the head; exit processing so it can be retried later
        set({ status: "error", error: `Print failed: ${error}` as string });
        return;
      }
    }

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
    const paperWidthMM = get().paperWidthMM;

    const calculatedWidth = Math.round((paperWidthMM / 25.4) * dpi);

    const imageParam = new StarXpandCommandClass.Printer.ImageParameter(
      uri || "",
      calculatedWidth // Use calculated width based on actual printer specs
    );

    imageParam.setEffectDiffusion(true);

    const printer = new StarPrinterClass(settings);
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
      set({ status: "error", error: "problem printing" + error as string });
      throw new Error(error as string);
    }
    finally {
      await printer.close().catch((closeError: any) => {
        console.warn("Failed to close printer connection:", closeError);
        set({ status: "error", error: "problem closing printer" + closeError as string });
      });
      await printer.dispose().catch((disposeError: any) => {
        console.warn("Failed to dispose printer object:", disposeError);
        set({ status: "error", error: "problem disposing printer" + disposeError as string });
      });
    }
  },

  // enqueue an order and start processing if not already printing
  setAddToPrintQueue: (order: Order) => {
    const updatedQueue = [...get().printJobQueue, order];
    set({ printJobQueue: updatedQueue });

    // trigger processing if idle
    if (get().status !== "printing") {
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
const useGetPrinterWidth = () => {
  return usePrintStore((state) => state.printerWidth);
};
const useSetPrinterWidth = (width: number) => {
  usePrintStore.getState().setPrinterWidth(width);
};
const useGetPrinterDPI = () => {
  return usePrintStore((state) => state.printerDPI);
};
const useGetPaperWidthMM = () => {
  return usePrintStore((state) => state.paperWidthMM);
};
const useSetPrinterDPI = (dpi: number) => {
  usePrintStore.getState().setPrinterDPI(dpi);
};
const useSetPaperWidthMM = (widthMM: number) => {
  usePrintStore.getState().setPaperWidthMM(widthMM);
};
const useSetScaleFactor = (scaleFactor: number) => {
  usePrintStore.getState().setScaleFactor(scaleFactor);
};
const useGetScaleFactor = () => {
  return usePrintStore((state) => state.scaleFactor);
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
  useGetPrinterWidth,
  useSetPrinterWidth,
  useGetPrinterDPI,
  useGetPaperWidthMM,
  useSetPrinterDPI,
  useSetPaperWidthMM,
  useSetScaleFactor,
  useGetScaleFactor,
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