import { create } from "zustand";
import {
  Printer,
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


export interface PrintState {

  initialize: (franchiseId: number) => Promise<void>;

  printers: Printer[];

  discoveredPrinters: {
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
  receiptStyles: {
    customer: ReceiptStyle;
    kitchen: ReceiptStyle;
    merchant: ReceiptStyle;
  } | null;


  // current job being worked on
  currentJobId: number | null;
  isProcessing: boolean;

  // already printed order ids
  printedOrderIds: Set<number>;

  updatePrinter: (printerId: string, recipe: (printer: Printer) => void) => void;

  // queue data and actions
  processor: PrintProcessor; // processor singleton
  jobs: Map<string, PrintJob>; // string is job id
  currentJob: PrintJob | null;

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

      printers: [],
      discoveredPrinters: { star: [], epson: [] },
      receiptStyles: null,

      StarManager: null,
      EpsonManager: null,

      discoveryTimeout: 10000,
      status: "uninitialized",
      error: null,


      printedOrderIds: new Set<number>(),

      receiptRef: null,
      receiptReady: false,

      printJobQueue: [],
      currentJobId: null,
      isProcessing: false,

      jobListeners: new Set<(jobId: string) => void>(),



      // initializes star manager
      initialize: async (franchiseId: number) => {
        //  await fetchReceiptStyles(franchiseId);

        const styles = await fetchReceiptStyles(franchiseId

        );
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
        set((state) => {
          const printer = state.printers.find((p) => p.id === printerId);
          if (!printer) {
            throw new Error(`Printer with id ${printerId} not found`);
          }
          recipe(printer);
        });
      },

      processor: PrintProcessor.getInstance(),
      queue: new Map<string, PrintRequest>(),
      jobs: new Map<string, PrintJob>(),

      queueIsProcessing: false,


      jobListeners: (job: PrintJob) => {
        console.log("[job listeners] current job id: ", job.id);
        console.log("current job being processed: ", job);
      },

      queueListeners: (jobs: PrintJob[]) => {
        console.log("[queue listeners] queue length: ", jobs.length);
      },



    })),
    {
      name: "printer",
      storage: createJSONStorage(() => AsyncStorage),
      version: 9,
      partialize: (state) => ({
        printers: state.printers,
      }),

    },
  ),
);

// --- Exported hooks and actions ---


export default usePrintStore;
