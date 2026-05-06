import { create } from "zustand";
import { Order } from "../../universal/interfaces";
import type { RefObject } from "react";
import type ViewShot from "react-native-view-shot";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createEpsonManager,
  discoverStarPrinters,
  type DrawerReportData,
  createStarManager,
  discoverEpsonPrinters,
  type Printer,
  PrintQueueItem,
} from "./PrinterUtils";
import { immer } from "zustand/middleware/immer";

import type {
  InterfaceType,
  StarDeviceDiscoveryManager,
  StarDeviceDiscoveryManager as StarDeviceDiscoveryManagerSdk,
  StarPrinter,

} from "react-native-star-io10";
import { fetchReceiptStyles } from "./PrinterUtils/fetch";

import type { DrawerTransaction, PastSession, PastSessionDetails } from "../../universal/interfaces";
import { ReceiptStyle } from "../../universal/interfaces";

import type { DeviceInfo, PrintersDiscovery } from "react-native-esc-pos-printer";


/*
all the print settings and configuration will be stored here. namely, the
printer discovery and lifecycle management will be stored in this file.

do NOT change anything in this file unless you can test your changes
with a printer

made with <3 from gio and casey :)
*/


export interface PrintState {

  initialize: (franchiseId?: number) => Promise<void>;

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
  receiptStyles: ReceiptStyle | null;

  // queue of objects to be printed
  printJobQueue: PrintQueueItem[];

  // current job being worked on
  currentJobId: number | null;
  isProcessing: boolean;

  // already printed order ids
  printedOrderIds: Set<number>;

  updatePrinter: (printerId: string, recipe: (printer: Printer) => void) => void;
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



      // initializes star manager
      initialize: async (franchiseId?: number) => {
        //  await fetchReceiptStyles(franchiseId);
        await createStarManager(async () => await discoverStarPrinters());
        await createEpsonManager(async () => await discoverEpsonPrinters());

      },


      discoverStarPrinters: () => discoverStarPrinters(),
      discoverEpsonPrinters: () => discoverEpsonPrinters(),

      addJobToQueue: (job: PrintQueueItem) => {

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
