import { create } from "zustand";
import { Order } from "../../universal/interfaces";
import type { RefObject } from "react";
import type ViewShot from "react-native-view-shot";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AndroidBluetoothPrinterModule,
  addBluetoothPrinterByAddressAction,
  addToPrintQueueAction,
  applyPrinterRecommendationAction,
  captureReceiptAction,
  discoverEpsonPrinters,
  discoverStarPrinters,
  getDefaultSelectedInterfaces,
  openRegisterAction,
  printDrawerReportAction,
  printReceiptAction,
  printTestAction,
  processPrintQueueAction,
  refreshPrinterMetadataAction,
  scanAndroidBluetoothPrintersAction,
  setPrinterProfileAction,
  setPrinterRolesForIdAction,
  setPrinterRoutingEnabledAction,
  type DrawerReportData,
  createStarManager,
  connectById,
  disconnectById,
} from "./PrinterUtils";

/*
all the print settings and configuration will be stored here. namely, the
printer discovery and lifecycle management will be stored in this file.

do NOT change anything in this file unless you can test your changes
with a printer

made with <3 from gio and casey :)
*/


const usePrintStore = create<PrintState>()(
  persist(
    (set, get) => ({
      // --- State ---

      printers: [],
      discoveredPrinters: { star: [], epson: [] },



      StarManager: null,
      discoveryTimeoutHandle: null
      ,
      status: "uninitialized",
      error: null,


      selectedInterfaces: getDefaultSelectedInterfaces(),
      discoveryTimeout: 10000,
      printedOrderIds: new Set<number>(),
      receiptRef: null,
      receiptReady: false,
      printJobQueue: [],
      orderInQuestion: null,
      receiptTypeInQuestion: null,
      currentJobId: null,
      isProcessing: false,
      drawerReportData: null,
      drawerReportRef: null,
      drawerReportReady: false,


      // initializes star manager
      initialize: async () => {

        // step 1. ensure location services, connection, etc


        // step 2. create star manager
        void createStarManager(
          get,
          set,
          () => { // on successful star creation, discover star printers
            discoverStarPrinters(get, set)

          }

        ),

          console.log("star manager created");
      },



      // calling discoverPrinters references the actual function
      discoverStarPrinters: () => discoverStarPrinters(
        get,
        set,
      ),


      discoverEpsonPrinters: () => discoverEpsonPrinters(get, set),

      // --- Connection lifecycle ---
      connectPrinterById: (printerId: string) => connectById(printerId, set, get),

      disconnectPrinterById: (printerId: string) => disconnectById(printerId, set, get),


      openRegister: () => openRegisterAction(get),

      printDrawerReport: (data: DrawerReportData) =>
        printDrawerReportAction(get, set, data),

      printReceipt: async (
        role: PrinterRole = "register",
        printerIdOverride?: string,
      ) => printReceiptAction(get, role, printerIdOverride),

      printTest: (printerId?: string) => printTestAction(get, set, printerId),

      // --- Simple setters / getters ---

      setReceiptRef: (ref: RefObject<ViewShot>) => {
        set({ receiptRef: ref });
      },
      setOrderInQuestion: (order: Order) => {
        set({ orderInQuestion: order });
      },
      setReceiptReady: (ready: boolean) => {
        set({ receiptReady: ready });
      },
      getOrderInQuestion: () => get().orderInQuestion,
      getDiscoveredPrinters: () => get().printers,

      getAssignedPrinterIds: (role: PrinterRole) =>
        get().printerAssignments[role] || [],



      getConnectedPrinters: () =>
        get().printers.filter((printer) => printer.PrinterConfig.connected),

      getPrinterRouting: () => get().printerRouting,


      setPrinterProfile: (
        printerOrId: PrinterDevice | string,
        patch: Partial<PrinterProfile>,
      ) => setPrinterProfileAction(get, set, printerOrId, patch),

      setPrinterRolesForId: (printerId: string, roles: PrinterRole[]) =>
        setPrinterRolesForIdAction(get, set, printerId, roles),
    }),
    {
      name: "printer",
      storage: createJSONStorage(() => AsyncStorage),
      version: 8,
      partialize: (state) => ({
        printers: state.printers,
        discoveryTimeout: state.discoveryTimeout,
      }),

    },
  ),
);

// --- Exported hooks and actions ---

const setOrderInQuestion = (order: Order) =>
  usePrintStore.getState().setOrderInQuestion(order);

const useGetOrderInQuestion = () =>
  usePrintStore((state) => state.orderInQuestion);

const useGetStatus = () => usePrintStore((state) => state.status);

const useGetPrinters = () =>
  usePrintStore((state) => state.printers);

const useGetPrinterCollections = () => usePrintStore((state) => state.printers);

const useGetPrinterAssignments = () =>
  usePrintStore((state) => state.printerAssignments);

const useGetPrinterProfiles = () =>
  usePrintStore((state) => state.printerProfiles);

const useGetPrinterMetadata = () =>
  usePrintStore((state) => state.printerMetadata);

const useGetPrinterRouting = () =>
  usePrintStore((state) => state.printerRouting);

const useGetConnectedPrinterIds = () =>
  usePrintStore((state) => state.connectedPrinterIds);

const useGetScannedBluetoothPrinters = () =>
  usePrintStore((state) => state.scannedBluetoothPrinters);

const useGetManager = () => usePrintStore((state) => state.StarManager);

const useGetError = () => usePrintStore((state) => state.error);

const useGetReceiptRef = () => usePrintStore((state) => state.receiptRef);

const initialize = () => usePrintStore.getState().initialize();


const initializeManager = () => initialize();

const printReceipt = () => usePrintStore.getState().printReceipt();

const printTest = (printerId?: string) =>
  usePrintStore.getState().printTest(printerId);

const setPrinterRolesForId = (printerId: string, roles: PrinterRole[]) =>
  usePrintStore.getState().setPrinterRolesForId(printerId, roles);

const setPrinterProfile = (printerOrId: any, patch: Partial<PrinterProfile>) =>
  usePrintStore.getState().setPrinterProfile(printerOrId, patch);

const setPrinterRoutingEnabled = (
  key: keyof PrinterRouting,
  printerId: string,
  enabled: boolean,
) => usePrintStore.getState().setPrinterRoutingEnabled(key, printerId, enabled);

const refreshPrinterMetadata = (printerId: string) =>
  usePrintStore.getState().refreshPrinterMetadata(printerId);

const applyPrinterRecommendation = (printerId: string) =>
  usePrintStore.getState().applyPrinterRecommendation(printerId);

const setReceiptReady = (ready: boolean) =>
  usePrintStore.getState().setReceiptReady(ready);

const useGetReceiptTypeInQuestion = () =>
  usePrintStore((state) => state.receiptTypeInQuestion);

const addToPrintQueue = (
  order: Order,
  manual = false,
  options?: AddToPrintQueueOptions,
) => addToPrintQueueAction(usePrintStore, order, manual, options);

export {
  setOrderInQuestion,
  useGetOrderInQuestion,
  useGetStatus,
  useGetPrinters,
  useGetPrinterCollections,
  useGetPrinterAssignments,
  useGetPrinterProfiles,
  useGetPrinterMetadata,
  useGetPrinterRouting,
  useGetConnectedPrinterIds,
  useGetScannedBluetoothPrinters,
  useGetManager,
  useGetError,
  initialize,
  initializeManager,
  printReceipt,
  printTest,
  useGetReceiptRef,
  useGetReceiptTypeInQuestion,
  setPrinterRolesForId,
  setPrinterProfile,
  setPrinterRoutingEnabled,
  refreshPrinterMetadata,
  applyPrinterRecommendation,
  setReceiptReady,
  addToPrintQueue,
};

export default usePrintStore;
