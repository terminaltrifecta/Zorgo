import { create } from "zustand";
import { Order } from "../../universal/interfaces";
import type { RefObject } from "react";
import type ViewShot from "react-native-view-shot";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AndroidBluetoothPrinterModule,
  DEFAULT_ASSIGNMENTS,
  DEFAULT_PRINTER_COLLECTIONS,
  DEFAULT_ROUTING,
  addBluetoothPrinterByAddressAction,
  addToPrintQueueAction,
  applyPrinterRecommendationAction,
  captureReceiptAction,
  checkPrinterConnectivityAction,
  connectPrinterByIdAction,
  disconnectPrinterByIdAction,
  discoverEpsonPrintersAction,
  discoverStarPrintersAction,
  getConnectedPrinters as getConnectedPrinterDevices,
  flattenPrinterCollections,
  getDefaultProfile,
  getDefaultSelectedInterfaces,
  getInterfaceTypeEnum,
  getPrinterId,
  getPrintersForRole as getPrinterDevicesForRole,
  hydratePrinterStoreState,
  normalizeSavedBluetooth,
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
  togglePrinterRoleAssignmentAction,
  type DrawerReportData,
  type PrinterAssignments,
  type PrinterCollections,
  type PrinterProfile,
  type PrinterRole,
  type PrinterRouting,
  type PrintState,
  type StarPrinter,
  type AddToPrintQueueOptions,
  initializeStarManagerAction,
} from "./PrinterUtils";

/*
all the print settings and configuration will be stored here. namely, the
printer discovery and lifecycle management will be stored in this file.

do NOT change anything in this file unless you can test your changes
with a printer

made with <3 from gio and casey :)
*/

export type {
  DrawerReportData,
  DrawerTransaction,
  PrinterImagePrintJobKind,
  PrinterAssignments,
  PrinterCollections,
  PrinterMetadata,
  PrinterPaperPreset,
  PrinterProvider,
  PrinterProfile,
  ProviderPrinterEntry,
  PrinterRecommendation,
  PrinterRole,
  PrinterRouting,
  SavedBluetoothPrinter,
} from "./PrinterUtils";

const usePrintStore = create<PrintState>()(
  persist(
    (set, get) => ({
      // --- State ---
      printers: DEFAULT_PRINTER_COLLECTIONS,
      scannedBluetoothPrinters: [],
      connectedPrinterIds: [],
      printerAssignments: DEFAULT_ASSIGNMENTS,
      printerRouting: DEFAULT_ROUTING,
      printerProfiles: {},
      printerMetadata: {},
      manager: null,
      discoveryTimeoutHandle: null,
      status: "uninitialized",
      selectedInterfaces: getDefaultSelectedInterfaces(),
      error: null,
      discoveryTimeout: 10000,
      savedBluetoothPrinters: [],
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

      initialize: () => initializeStarManagerAction(get, set),

      // --- Discovery actions ---
      discoverStarPrinters: () => discoverStarPrintersAction(get, set),
      discoverEpsonPrinters: () => discoverEpsonPrintersAction(get, set),

      scanAndroidBluetoothPrinters: () =>
        scanAndroidBluetoothPrintersAction(get, set),

      addBluetoothPrinterByAddress: (address: string, name?: string) =>
        addBluetoothPrinterByAddressAction(get, set, address, name),

      // --- Connection lifecycle ---
      connectPrinterById: (printerId: string) =>
        connectPrinterByIdAction(get, set, printerId),

      disconnectPrinterById: (printerId: string) =>
        disconnectPrinterByIdAction(get, set, printerId),

      checkPrinterConnectivity: () => checkPrinterConnectivityAction(get, set),

      processPrintQueue: () => processPrintQueueAction(get, set),

      captureReceipt: () => captureReceiptAction(get),

      setPrinterRoutingEnabled: (key, printerId, enabled) =>
        setPrinterRoutingEnabledAction(get, set, key, printerId, enabled),

      applyPrinterRecommendation: (printerId: string) =>
        applyPrinterRecommendationAction(get, printerId),

      refreshPrinterMetadata: (printerId: string) =>
        refreshPrinterMetadataAction(get, set, printerId),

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
      getDiscoveredPrinters: () => flattenPrinterCollections(get().printers),

      getAssignedPrinterIds: (role: PrinterRole) =>
        get().printerAssignments[role] || [],

      getPrintersForRole: (role: PrinterRole) =>
        getPrinterDevicesForRole(
          flattenPrinterCollections(get().printers),
          get().printerAssignments,
          get().connectedPrinterIds,
          role,
        ),

      getConnectedPrinters: () =>
        getConnectedPrinterDevices(
          flattenPrinterCollections(get().printers),
          get().connectedPrinterIds,
        ),

      getPrinterRouting: () => get().printerRouting,

      getPrinterProfile: (printerId: string) => {
        const profile = get().printerProfiles[printerId];
        if (profile) return profile;
        const printer = flattenPrinterCollections(get().printers).find(
          (p: any) => getPrinterId(p) === printerId,
        );
        return getDefaultProfile(printer);
      },

      getPrinterMetadata: (printerId: string) =>
        get().printerMetadata[printerId] || null,

      togglePrinterRoleAssignment: (
        printerOrId: StarPrinter | string,
        role: PrinterRole,
      ) => togglePrinterRoleAssignmentAction(get, set, printerOrId, role),

      setPrinterProfile: (
        printerOrId: StarPrinter | string,
        patch: Partial<PrinterProfile>,
      ) => setPrinterProfileAction(get, set, printerOrId, patch),

      setPrinterRolesForId: (printerId: string, roles: PrinterRole[]) =>
        setPrinterRolesForIdAction(get, set, printerId, roles),
    }),
    {
      name: "printer",
      storage: createJSONStorage(() => AsyncStorage),
      version: 6,
      partialize: (state) => ({
        printers: state.printers,
        savedBluetoothPrinters: state.savedBluetoothPrinters,
        discoveryTimeout: state.discoveryTimeout,
      }),
      migrate: (persistedState, fromVersion) => {
        const p = (persistedState as Record<string, unknown>) || {};
        if (fromVersion < 4) {
          return {
            ...p,
            savedBluetoothPrinters: normalizeSavedBluetooth(
              p.savedBluetoothPrinters,
            ),
            discoveryTimeout:
              typeof p.discoveryTimeout === "number" &&
                Number.isFinite(p.discoveryTimeout)
                ? Math.min(120_000, Math.max(3_000, p.discoveryTimeout))
                : 10_000,
          };
        }
        return persistedState as Record<string, unknown>;
      },
      merge: (persistedState: any, currentState) => {
        return hydratePrinterStoreState(
          persistedState,
          currentState as PrintState,
          getInterfaceTypeEnum()?.Bluetooth,
        ) as PrintState;
      },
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
  usePrintStore((state) => flattenPrinterCollections(state.printers));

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

const useGetManager = () => usePrintStore((state) => state.manager);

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
