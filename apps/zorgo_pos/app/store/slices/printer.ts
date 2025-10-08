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
  discoveredPrinters: Printer[];
  selectedPrinters: Printer[];
  manager: StarDeviceDiscoveryManager | null;
  status:
  | "uninitialized" // manager is not initialized
  | "initialized"
  | "discovering"
  | "discovered" // printers found but not selected
  | "connected" // ready to print
  | "error"; // check error message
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
    const selectedInterfaces: InterfaceType[] = [
      InterfaceType.Lan,
      InterfaceType.Usb,
    ];
    try {
      const newManager =
        (await StarDeviceDiscoveryManagerFactory.create(selectedInterfaces));

      // 1. tell the manager what to do when it finds a printer
      newManager.onPrinterFound = (printer: StarPrinter) => {
        const newPrinter: Printer = {
          printer_id: printer.connectionSettings.identifier, // unique identifier for the printer
          interfaceType: printer.connectionSettings.interfaceType,
          model: printer.information?.model,
          mode: "POS", // default to POS printer (option to change must be shown in settings)
        };

        set({ discoveredPrinters: [...get().discoveredPrinters, newPrinter] }); // adds to discovered printers
      };
      set({ manager: newManager });
      get().discoverPrinters();

      // set({ status: "discovering", discoveredPrinters: [], error: null });
    } catch (error) {
      console.error("Error initializing manager:", error);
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

      console.log(
        "Successfully fetched receipt components",
        data,
        "receipt components"
      );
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

      // 1. tell the manager what to do when it finds a printer
      manager.onPrinterFound = (printer: StarPrinter) => {
        const newPrinter: Printer = {
          printer_id: printer.connectionSettings.identifier, // unique identifier for the printer
          interfaceType: printer.connectionSettings.interfaceType,
          model: printer.information?.model,
          mode: "POS", // default to POS printer (option to change must be shown in settings)
        };
        set({ discoveredPrinters: [...get().discoveredPrinters, newPrinter] }); // adds to discovered printers
      };

      // 2. start discovery
      set({ status: "discovering", discoveredPrinters: [], error: null });
      await manager.startDiscovery();
      set({ status: "discovering" });

      // 3. wait for discovery to end, forcefully stop it after discoveryTimeout
      setTimeout(async () => {
        await manager.stopDiscovery();
        if (get().discoveredPrinters.length > 0) {
          set({ status: "discovered" });
        } else {
          set({ status: "initialized" });
        }
      }, discoveryTimeout);
    } catch (error) {
      throw new Error(error as string);
    } finally {
      set({ status: "discovered" });
    }
  },

  // captures receipt, returns the uri
  captureReceipt: async () => {
    const receiptRef = get().receiptRef;
    if (!receiptRef) {
      throw new Error("Receipt ref not initialized");
    }

    const uri = await captureRef(receiptRef, {
      format: "png",
      quality: 0.8,
    });
    return uri;
  },

  // print receipt
  printReceipt: async () => {
    // Skip print operations on web platform
    if (Platform.OS === "web") {
      console.log("Web platform detected, skipping print operation");
      return;
    }
    console.log("receipt ref", get().receiptRef);
    const uri = await get().captureReceipt();


    const settings = new StarConnectionSettings();

    // use the first printer for now, but this should be dynamic
    settings.interfaceType = get().selectedPrinters[0]
      .interfaceType as InterfaceType;
    settings.identifier = get().selectedPrinters[0].printer_id;

    const imageParameter = new StarXpandCommand.Printer.ImageParameter(
      uri,
      get().printerWidth
    );

    const printer = new StarPrinter(settings);

    try {
      await printer.open();
      const builder = new StarXpandCommand.StarXpandCommandBuilder();
      builder.addDocument(
        new StarXpandCommand.DocumentBuilder().addPrinter(
          new StarXpandCommand.PrinterBuilder()
            .actionPrintImage(imageParameter)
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
export const getOrderInQuestion = () => {
  return usePrintStore.getState().getOrderInQuestion();
};