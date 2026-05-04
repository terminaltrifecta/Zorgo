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


import type { DeviceInfo, PrintersDiscovery } from "react-native-esc-pos-printer";


/*
all the print settings and configuration will be stored here. namely, the
printer discovery and lifecycle management will be stored in this file.

do NOT change anything in this file unless you can test your changes
with a printer

made with <3 from gio and casey :)
*/


export interface PrintState {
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

  // queue of objects to be printed
  printJobQueue: PrintQueueItem[];

  // current job being worked on
  currentJobId: number | null;
  isProcessing: boolean;

  // already printed order ids
  printedOrderIds: Set<number>;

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
      initialize: async () => {

        // step 1. ensure location services, connection, etc


        // step 2. create star manager
        await createStarManager(
          () => { // on successful star creation, discover star printers
            discoverStarPrinters(get(), set)

          }

        ),

          await createEpsonManager(get, set, () => {
            discoverEpsonPrinters(get, set)
          })

      },


      // calling discoverPrinters references the actual function
      discoverStarPrinters: () => discoverStarPrinters(
        get,
        set,
      ),


    })),
    {
      name: "printer",
      storage: createJSONStorage(() => AsyncStorage),
      version: 8,
      partialize: (state) => ({
        printers: state.printers,
      }),

    },
  ),
);

// --- Exported hooks and actions ---


export default usePrintStore;
