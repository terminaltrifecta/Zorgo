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

  receiptRef: RefObject<ViewShot> | null;
  receiptComponents: ReceiptComponent[];
  receiptTemplates: ReceiptTemplate[];

  getReceiptComponents: () => Promise<void>;
  getReceiptTemplates: () => Promise<void>;
  initializePrinters: () => Promise<void>;
  initializeReceipts: () => Promise<void>;
  discoverPrinters: () => Promise<void>;
  initializeManager: () => Promise<void>;
  captureReceipt: () => Promise<string>;
  printReceipt: () => Promise<void>;

  getDiscoveredPrinters: () => Printer[];
  getSelectedPrinters: () => Printer[];
  getRetries: () => number;
  getPrinterWidth: () => number;

  orderInQuestion: Order | null;


  setReceiptRef: (ref: RefObject<ViewShot>) => void;
  setOrderInQuestion: (order: Order) => void;
  getOrderInQuestion: () => Order | null;
}

const initialState: PrintState = {
  discoveredPrinters: [],
  selectedPrinters: [],
  manager: null,
  status: "uninitialized",
  error: null,
  retries: 0,

  printerWidth: 384, // default to 384px - can be changed in settings

  receiptRef: null,
  receiptComponents: [],
  receiptTemplates: [],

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
  getPrinterWidth: () => 384,

  setReceiptRef: (ref: RefObject<ViewShot>) => { },
  setOrderInQuestion: (order: Order) => { },
  getOrderInQuestion: () => null,
};

// keep all interfaces selected by default

const discoveryTimeout = 10000;

const usePrintStore = create<PrintState>()((set, get) => ({
  ...initialState,

  initializeManager: async () => {
    set({ status: "uninitialized" });
    const selectedInterfaces: InterfaceType[] = [
      InterfaceType.Lan,
      InterfaceType.Usb,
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

      set({ receiptComponents: data });
    } catch (error) {
      console.error("Exception fetching receipt components:", error);
    }

    try {
      const { data, error } = await supabase
        .from("receipt_templates")
        .select("*, receipt_layout(layout_id, template_id, component_id, display_order, properties)")
        .eq("franchise_id", franchise_id);
      if (error) throw error;
      console.log("Successfully fetched receipt templates", data.length, "receipt templates");
      set({ receiptTemplates: data });
    } catch (error) {
      throw new Error(error as string);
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
    else {

    }

    set({ error: "capturing ref" });
    const uri = await captureRef(receiptRef.current, {
      format: "jpg",
      quality: 0.9,
      result: "tmpfile",
      width: get().printerWidth, // optional but useful to force sizing
    });

    console.log("CAPTUREBHFSDHDFSJUDFSIIJDFSKHDFSKH", uri);
    if (!receiptRef) {
      set({ error: "receipt ref not initialized" });
    }
    else if (!receiptRef.current) {
      set({ error: "current is unavailable" });
    }

    set({ error: "captured uri" });
    return uri;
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
    const imageParam = new StarXpandCommand.Printer.ImageParameter(
      uri,
      get().printerWidth
    );
    set({ error: "created image param: uri and source" + imageParam.width + " " + imageParam.source });

    set({ error: "creating printer object" });
    const printer = new StarPrinter(settings);
    try {
      await printer.open();
      set({ error: "opened printer" });
      const builder = new StarXpandCommand.StarXpandCommandBuilder();
      builder.addDocument(
        new StarXpandCommand.DocumentBuilder().addPrinter(
          new StarXpandCommand.PrinterBuilder()
            .actionPrintImage(imageParam)
            .actionFeedLine(1)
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
  getOrderInQuestion: () => {
    return get().orderInQuestion;
  },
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