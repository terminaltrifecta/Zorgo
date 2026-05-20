import { create } from "zustand";
import {
  PrintJob,
  ReceiptStyle,
  DrawerReportData,
  PrintOrderRequest,
  PrintDrawerReportRequest,
  PrinterActionRequest,
} from "../../universal/interfaces";
import type { RefObject } from "react";
import type ViewShot from "react-native-view-shot";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createEpsonManager,
  createNormalizedPrinters,
  createStarManager,
  dedupeNormalizedPrinters,
  discoverEpsonPrinters as discoverRawEpsonPrinters,
  discoverPrinterDevices,
} from "./PrinterUtils";
import { immer } from "zustand/middleware/immer";
import { current } from "immer";
import deepObjectUpdate from "../../universal/utils/deepObjectUpdate";
import { enableMapSet } from "immer";
import { Printer } from "./PrinterUtils/Printer";


import type {
  InterfaceType,
  StarDeviceDiscoveryManager,
  StarDeviceDiscoveryManager as StarDeviceDiscoveryManagerSdk,
  StarPrinter,

} from "react-native-star-io10";
import type { Order } from "../../universal/interfaces";

import { fetchReceiptStyles } from "./PrinterUtils/fetch";


import type { DeviceInfo, PrintersDiscovery } from "react-native-esc-pos-printer";
import { PrintProcessor } from "./PrinterUtils/queue";

import { PrinterInfo, PersistedPrinterConfig } from "../../universal/interfaces";

/** Plain copy of printer.info — class instances are not immer drafts, so current() cannot be used. */
function clonePrinterInfo(info: PrinterInfo): PrinterInfo {
  const next = {} as PrinterInfo;
  (Object.keys(info) as (keyof PrinterInfo)[]).forEach((key) => {
    const field = info[key];
    if (field) next[key] = { ...field };
  });
  return next;
}

/*
all the print settings and configuration will be stored here. namely, the
printer discovery and lifecycle management will be stored in this file.

do NOT change anything in this file unless you can test your changes
with a printer

made with <3 from gio and casey 
*/



export const defaultStyle = {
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

  initialize: (franchiseId?: number) => Promise<void>;

  printers: Map<string, Printer>; // string is printer id

  addPrinter: (printer: Printer) => void;

  discoverPrinters: () => Promise<void>;

  connectPrinter: (printerId: string) => Promise<void>;

  disconnectPrinter: (printerId: string) => Promise<void>;

  disconnectAllPrinters: () => Promise<void>;

  updatePrinter: (printerId: string, updates: Partial<PrinterInfo>) => void;

  // Persisted config cache: keyed by "provider:id", holds only user-configurable fields.
  // Applied automatically when a known printer is rediscovered.
  savedPrinterConfigs: Record<string, PersistedPrinterConfig>;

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


  // queue data and actions
  processor: PrintProcessor; // processor singleton
  jobs: Map<string, PrintJob>; // string is job id
  currentJobId: string | null;

  queueIsProcessing: boolean; // process lock 

  _createJob: (request: PrintJob) => void;

  updateJob: (jobId: string, propertyPath: string[], newVal: unknown) => void;

  requestPrinterJob: (request: PrintOrderRequest | PrintDrawerReportRequest | PrinterActionRequest) => void;

}

export type SetPrintState = (
  partial: Partial<PrintState> | ((state: PrintState) => Partial<PrintState>),
) => void;



const usePrintStore = create<PrintState>()(
  persist(
    immer((set, get) => ({
      // --- State ---

      // initializes star manager
      initialize: async (franchiseId?: number) => {
        enableMapSet();


        // step 1. fetch receipt styles
        const {
          customerReceipt,
          kitchenReceipt,
          merchantReceipt
        } = await fetchReceiptStyles(franchiseId);

        // step 2. set receipt styles

        set((state) => {
          state.receiptStyles.set("customer", customerReceipt);
          state.receiptStyles.set("kitchen", kitchenReceipt);
          state.receiptStyles.set("merchant", merchantReceipt);
        });

        const starManager = await createStarManager(get().discoveryTimeout);
        const epsonManager = await createEpsonManager();

        set({
          StarManager: starManager,
          EpsonManager: epsonManager,
          status: "initialized",
          error: null,
        });

        await get().discoverPrinters();

      },

      printers: new Map<string, Printer>(),

      addPrinter: (printer: Printer) => {
        set((state) => {
          state.printers.set(printer.id, printer);
        });
      },

      connectPrinter: async (printerId: string) => {
        const printer = get().printers.get(printerId);
        if (!printer) {
          console.warn(`Printer ${printerId} not found`);
          return;
        }

        const result = await printer.connect();

        set((state) => {
          const storedPrinter = state.printers.get(printerId);
          if (!storedPrinter) return;

          storedPrinter.info.isConnnected.value = result.success;
          storedPrinter.info.status.value = result.success ? "connected" : "disconnected";
          storedPrinter.info.error.value = result.success
            ? null
            : result.error instanceof Error
              ? result.error.message
              : String(result.error);
          state.status = result.success ? "connected" : "error";
          state.error = result.success ? null : storedPrinter.info.error.value;
        });
      },

      disconnectPrinter: async (printerId: string) => {
        const printer = get().printers.get(printerId);
        if (!printer) {
          console.warn(`Printer ${printerId} not found`);
          return;
        }

        const result = await printer.disconnect();

        set((state) => {
          const storedPrinter = state.printers.get(printerId);
          if (!storedPrinter) return;

          storedPrinter.info.isConnnected.value = false;
          storedPrinter.info.status.value = result.success ? "disconnected" : "disconnect_failed";
          storedPrinter.info.error.value = result.success
            ? null
            : result.error instanceof Error
              ? result.error.message
              : String(result.error);
          state.error = result.success ? state.error : storedPrinter.info.error.value;
        });
      },

      disconnectAllPrinters: async () => {
        const printers = Array.from(get().printers.values());
        await Promise.allSettled(printers.map((printer) => printer.disconnect()));

        set((state) => {
          state.printers.forEach((printer) => {
            printer.info.isConnnected.value = false;
            printer.info.status.value = "disconnected";
          });
          state.status = "initialized";
          state.error = null;
        });
      },

      updatePrinter: (printerId: string, updates: Partial<PrinterInfo>) => {
        set((state) => {
          const printer = state.printers.get(printerId);
          if (!printer) {
            console.warn(`Printer ${printerId} not found`);
            return;
          }

          // Class instances are not immer-draftable — clone fields to plain objects before replacing info.
          const nextInfo = clonePrinterInfo(printer.info);
          (Object.entries(updates) as [keyof PrinterInfo, PrinterInfo[keyof PrinterInfo]][]).forEach(([key, fieldUpdate]) => {
            const currentField = nextInfo[key];
            if (!currentField || !fieldUpdate) return;
            nextInfo[key] = {
              ...currentField,
              ...fieldUpdate,
              value: fieldUpdate.value,
            };
          });

          printer.info = nextInfo;
          state.printers.set(printerId, printer);

          const configKey = `${printer.provider}:${printer.id}`;
          const { isConnnected: _c, status: _s, error: _e, interfaceType: _i, model: _m, ...configurable } = nextInfo;
          state.savedPrinterConfigs[configKey] = configurable;
        });
      },

      savedPrinterConfigs: {} as Record<string, PersistedPrinterConfig>,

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


      discoverPrinters: async () => {
        const starManager = get().StarManager;
        const epsonManager = get().EpsonManager;

        if (!starManager || !epsonManager) {
          set({ status: "error", error: "Printer managers not initialized" });
          return;
        }

        console.log("about to try discovery")
        set({ status: "discovering", error: null });

        try {
          const discovered = await discoverPrinterDevices({
            starManager,
            epsonManager,
            discoveryTimeout: get().discoveryTimeout,
          });

          console.log("normalized printers", discovered);
          const normalizedPrinters = createNormalizedPrinters(discovered.star, discovered.epson);
          const newPrinters = dedupeNormalizedPrinters(normalizedPrinters, get().printers);

          console.log("new printers", newPrinters);

          set((state) => {
            newPrinters.forEach((printer) => {
              const configKey = `${printer.provider}:${printer.id}`;
              const saved = state.savedPrinterConfigs[configKey];
              if (saved) {
                // current() extracts a plain snapshot — without this, spreading the immer
                // draft proxy leaves live proxy references in printer.info that become
                // invalid (Proxy handler is null) once the set() callback returns.
                printer.info = { ...printer.info, ...current(saved) };
              }
              state.printers.set(printer.id, printer);
            });
            state.status = state.printers.size > 0 ? "discovered" : "initialized";
          });
        } catch (error) {
          set({ status: "error", error: error instanceof Error ? error.message : String(error) });
        }
      },

      _createJob: (request: PrintJob) => {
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

      requestPrinterJob: (request: PrintOrderRequest | PrintDrawerReportRequest | PrinterActionRequest) => {
        get().processor.enqueue(request);

      },



      processor: PrintProcessor.getInstance(),
      queue: new Map<string, unknown>(),
      jobs: new Map<string, PrintJob>(),

      queueIsProcessing: false,




    })),
    {
      name: "printer",
      storage: createJSONStorage(() => AsyncStorage),
      version: 11,
      partialize: (state) => ({
        savedPrinterConfigs: state.savedPrinterConfigs,
      }),
    },
  ),
);

// --- Exported hooks and actions ---

export const requestPrintJob = (request: PrintOrderRequest | PrintDrawerReportRequest | PrinterActionRequest) =>
  usePrintStore.getState().requestPrinterJob(request);

export function autoPrintOrder(order: Order) {
  usePrintStore.getState().requestPrinterJob(
    {
      requestType: "PrintOrderRequest",
      order: order,
      source: "auto",
      requestedStyle: "kitchen",
    }

  )

}

export function printCustomerReceipt(order: Order) {
  usePrintStore.getState().requestPrinterJob(
    {
      requestType: "PrintOrderRequest",
      order: order,
      source: "manual",
      requestedStyle: "customer",
    }

  )
}

export function printCustomerBill(order: Order) {
  usePrintStore.getState().requestPrinterJob(
    {
      requestType: "PrintOrderRequest",
      order: order,
      source: "manual",
      requestedStyle: "merchant",
    }

  )
}

export function printDrawerReport(drawerReport: DrawerReportData) {
  usePrintStore.getState().requestPrinterJob(
    {
      requestType: "PrintDrawerReportRequest",
      drawerReport: drawerReport,
      source: "manual",
    }
  )
}

export function openRegister() {
  usePrintStore.getState().requestPrinterJob(
    {
      requestType: "PrinterActionRequest",
      action_name: "open_register",
      vendor: "star",
      requiredMode: "any",
      source: "manual",
    }
  )
}

export default usePrintStore;