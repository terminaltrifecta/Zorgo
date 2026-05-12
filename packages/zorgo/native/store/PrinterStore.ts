import { create } from "zustand";
import {
  PrintJob,
  PrintRequest,
  ReceiptStyle,
  DrawerReportData,
} from "../../universal/interfaces";
import type { RefObject } from "react";
import type ViewShot from "react-native-view-shot";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createEpsonManager,
  discoverStarPrinters,
  createStarManager,
  discoverEpsonPrinters,
} from "./PrinterUtils";
import { immer } from "zustand/middleware/immer";
import deepObjectUpdate from "../../universal/utils/deepObjectUpdate";
import { enableMapSet } from "immer";
import { Printer } from "./PrinterUtils/Printer";


import type {
  InterfaceType,
  StarDeviceDiscoveryManager,
  StarDeviceDiscoveryManager as StarDeviceDiscoveryManagerSdk,
  StarPrinter,

} from "react-native-star-io10";


import { fetchReceiptStyles } from "./PrinterUtils/fetch";


import type { DeviceInfo, PrintersDiscovery } from "react-native-esc-pos-printer";
import { PrintProcessor } from "./PrinterUtils/queue";


/*
all the print settings and configuration will be stored here. namely, the
printer discovery and lifecycle management will be stored in this file.

do NOT change anything in this file unless you can test your changes
with a printer

made with <3 from gio and casey :)
*/



const defaultStyle = {
  "body": {
    "show_prices": true,
    "compact_view": true,
    "show_modifiers": true,
    "show_item_notes": true
  },
  "footer": {
    "show_tax": true,
    "show_tip": true,
    "show_subtotal": true,
    "custom_message": "",
    "show_grand_total": true,
    "show_service_fee": true,
    "total_line_label": "Total",
    "show_tax_breakdown": true,
    "show_suggested_tips": false,
    "suggested_tip_percentages": [
      0.2,
      0.15,
      0.1
    ]
  },
  "global": {
    "font_family": "sans-serif",
    "base_font_size": "large",
    "text_alignment": "left"
  },
  "header": {
    "show_logo": true,
    "show_time_info": true,
    "show_order_number": false,
    "order_number_style": "bold",
    "show_customer_name": true
  }
} as ReceiptStyle;

export interface PrintState {

  initialize: (franchiseId: number) => Promise<void>;

  printers: Map<string, Printer>; // string is printer id
  addPrinter: (printer: Printer) => void;

  connectPrinter: (printerId: string) => Promise<void>;
  disconnectPrinter: (printerId: string) => Promise<void>;

  discoveredPrinters: { // temporary storage for discovered printers
    star: StarPrinter[];
    epson: DeviceInfo[];
  };

  EpsonManager: typeof PrintersDiscovery | null;
  StarManager: StarDeviceDiscoveryManager | null;

  discoveryTimeout: number;

  status:
  | "uninitialized"
  | "initialized"
  | "discovering"
  | "discovered"
  | "connected"
  | "error"
  | "printing"
  error: string | null;

  // ref to receipt image
  receiptRef: RefObject<ViewShot> | null;
  receiptReady: boolean;

  receiptStyles: Map<"customer" | "kitchen" | "merchant", ReceiptStyle>;
  setReceiptStyle: (type: "customer" | "kitchen" | "merchant", style: ReceiptStyle) => void;
  getReceiptStyle: (type: "customer" | "kitchen" | "merchant") => ReceiptStyle;

  isProcessing: boolean;

  // already printed order ids
  printedOrderIds: Set<number>;

  updatePrinter: (printerId: string, recipe: (printer: Printer) => void) => void;

  // queue data and actions
  processor: PrintProcessor; // processor singleton
  jobs: Map<string, PrintJob>; // string is job id
  currentJobId: string | null;

  queueIsProcessing: boolean; // process lock 

  addJobToQueue: (request: PrintJob) => void;

  updateJob: (jobId: string, propertyPath: string[], newVal: unknown) => void;

}

export type SetPrintState = (
  partial: Partial<PrintState> | ((state: PrintState) => Partial<PrintState>),
) => void;



const usePrintStore = create<PrintState>()(
  persist(
    immer((set, get) => ({
      // --- State ---

      printers: new Map<string, Printer>(),

      addPrinter: (printer: Printer) => {
        set((state) => {
          state.printers.set(printer.id, printer);
        });
      },

      connectPrinter: async (printerId: string) => {
        const printer = get().printers.get(printerId);
        if (!printer) {
          throw new Error(`Printer with id ${printerId} not found`);
        }
        const result = await printer.connect();
        if (!result.success) {
          throw new Error(`Failed to connect printer with id ${printerId}`);
        }
      },

      disconnectPrinter: async (printerId: string) => {
        const printer = get().printers.get(printerId);
        if (!printer) {
          throw new Error(`Printer with id ${printerId} not found`);
        }
        const result = await printer.disconnect();
        if (!result.success) {
          throw new Error(`Failed to disconnect printer with id ${printerId}`);
        }
      },
      discoveredPrinters: { star: [], epson: [] },

      receiptStyles: new Map<"customer" | "kitchen" | "merchant", ReceiptStyle>([
        ["customer", defaultStyle],
        ["kitchen", defaultStyle],
        ["merchant", defaultStyle],
      ]),
      StarManager: null,
      EpsonManager: null,

      discoveryTimeout: 10000,
      status: "uninitialized",
      error: null,

      setReceiptStyle: (type: "customer" | "kitchen" | "merchant", style: ReceiptStyle) => {
        console.log("function called")
        set((state) => {
          state.receiptStyles.set(type, style);
        });
      },

      getReceiptStyle: (type: "customer" | "kitchen" | "merchant") => {
        const style = get().receiptStyles.get(type);
        if (!style) {
          throw new Error(`Receipt style for ${type} not found`);
        }
        return style;
      },

      currentJob: null,


      printedOrderIds: new Set<number>(),

      receiptRef: null,
      receiptReady: false,

      printJobQueue: [],
      currentJobId: null,
      isProcessing: false,

      jobListeners: new Set<(jobId: string) => void>(),



      // initializes star manager
      initialize: async (franchiseId: number) => {
        enableMapSet();
        //  await fetchReceiptStyles(franchiseId);

        await fetchReceiptStyles(franchiseId)
        await createStarManager(async () => await discoverStarPrinters());
        await createEpsonManager(async () => await discoverEpsonPrinters());

      },


      discoverStarPrinters: () => discoverStarPrinters(),
      discoverEpsonPrinters: () => discoverEpsonPrinters(),

      addJobToQueue: (request: PrintJob) => {
        set((state) => {
          state.jobs.set(request.id, request);
        });

      },

      updateJob: (jobId: string, propertyPath: string[], newVal: unknown) => {
        set((state) => {
          const job = state.jobs.get(jobId);
          if (!job) {
            throw new Error(`Job with id ${jobId} not found`);
          }
          state.jobs.set(jobId, deepObjectUpdate(job, propertyPath, newVal));
        });
      },


      updatePrinter: (printerId, recipe) => {
        console.log("updatePrinter function called");
      },

      processor: PrintProcessor.getInstance(),
      queue: new Map<string, PrintRequest>(),
      jobs: new Map<string, PrintJob>(),

      queueIsProcessing: false,




    })),
    {
      name: "printer",
      storage: createJSONStorage(() => AsyncStorage),
      version: 9,
      partialize: (state) => ({
      }),

    },
  ),
);

// --- Exported hooks and actions ---


export default usePrintStore;
