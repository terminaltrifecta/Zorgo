import { create } from "zustand";
import { Order } from "../../universal/interfaces";
import type { RefObject } from "react";
import type ViewShot from "react-native-view-shot";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AndroidBluetoothPrinterModule,
  DEFAULT_ASSIGNMENTS,
  DEFAULT_ROUTING,
  addBluetoothPrinterByAddressAction,
  addToPrintQueueAction,
  applyPrinterRecommendationAction,
  captureReceiptAction,
  checkPrinterConnectivityAction,
  connectPrinterByIdAction,
  createPrinterRecommendation,
  disconnectPrinterByIdAction,
  discoverStarPrintersAction,
  filterValidPrinterIds,
  getConnectedPrinters as getConnectedPrinterDevices,
  getDefaultProfile,
  getDefaultSelectedInterfaces,
  getInterfaceTypeEnum,
  getPrinterId,
  getPrintersForRole as getPrinterDevicesForRole,
  initializeStarManagerAction,
  normalizeProfile,
  normalizeSavedBluetooth,
  openRegisterAction,
  printDrawerReportAction,
  printReceiptAction,
  printTestAction,
  processPrintQueueAction,
  rebuildDiscoveredFromSavedBluetooth,
  refreshPrinterMetadataAction,
  scanAndroidBluetoothPrintersAction,
  setPrinterProfileAction,
  setPrinterRolesForIdAction,
  setPrinterRoutingEnabledAction,
  togglePrinterRoleAssignmentAction,
  type DrawerReportData,
  type PrinterAssignments,
  type PrinterMetadata,
  type PrinterProfile,
  type PrinterRole,
  type PrinterRouting,
  type PrintState,
  type StarPrinter,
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
  PrinterMetadata,
  PrinterPaperPreset,
  PrinterProfile,
  PrinterRecommendation,
  PrinterRole,
  PrinterRouting,
  SavedBluetoothPrinter,
} from "./PrinterUtils";

const usePrintStore = create<PrintState>()(
  persist(
    (set, get) => ({
      // --- State ---
      discoveredPrinters: [],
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
      currentJobId: null,
      isProcessing: false,
      drawerReportData: null,
      drawerReportRef: null,
      drawerReportReady: false,

      // --- Actions ---

      initializeStarManager: () => initializeStarManagerAction(get, set),

      discoverStarPrinters: () => discoverStarPrintersAction(get, set),

      scanAndroidBluetoothPrinters: () =>
        scanAndroidBluetoothPrintersAction(get, set),

      addBluetoothPrinterByAddress: (address: string, name?: string) =>
        addBluetoothPrinterByAddressAction(get, set, address, name),

      connectPrinterById: (printerId: string) =>
        connectPrinterByIdAction(get, set, printerId),

      disconnectPrinterById: (printerId: string) =>
        disconnectPrinterByIdAction(get, set, printerId),

      checkPrinterConnectivity: () => checkPrinterConnectivityAction(get, set),

      setPrinterRoutingEnabled: (key, printerId, enabled) =>
        setPrinterRoutingEnabledAction(get, set, key, printerId, enabled),

      applyPrinterRecommendation: (printerId: string) =>
        applyPrinterRecommendationAction(get, printerId),

      refreshPrinterMetadata: (printerId: string) =>
        refreshPrinterMetadataAction(get, set, printerId),

      captureReceipt: () => captureReceiptAction(get),

      printReceipt: async (
        role: PrinterRole = "register",
        printerIdOverride?: string,
      ) => printReceiptAction(get, role, printerIdOverride),

      processPrintQueue: () => processPrintQueueAction(get, set),

      openRegister: () => openRegisterAction(get),

      printDrawerReport: (data: DrawerReportData) =>
        printDrawerReportAction(get, set, data),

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
      getDiscoveredPrinters: () => get().discoveredPrinters,

      getAssignedPrinterIds: (role: PrinterRole) =>
        get().printerAssignments[role] || [],

      getPrintersForRole: (role: PrinterRole) =>
        getPrinterDevicesForRole(
          get().discoveredPrinters,
          get().printerAssignments,
          get().connectedPrinterIds,
          role,
        ),

      getConnectedPrinters: () =>
        getConnectedPrinterDevices(
          get().discoveredPrinters,
          get().connectedPrinterIds,
        ),

      getPrinterRouting: () => get().printerRouting,

      getPrinterProfile: (printerId: string) => {
        const profile = get().printerProfiles[printerId];
        if (profile) return profile;
        const printer = get().discoveredPrinters.find(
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
      version: 5,
      partialize: (state) => ({
        printerAssignments: state.printerAssignments,
        printerRouting: state.printerRouting,
        printerProfiles: state.printerProfiles,
        printerMetadata: state.printerMetadata,
        connectedPrinterIds: state.connectedPrinterIds,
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
        const persisted = persistedState || {};
        const current = currentState as PrintState;
        const oldRegister = Array.isArray(
          persisted?.printerAssignments?.register,
        )
          ? persisted.printerAssignments.register
          : [];
        const oldKitchen = Array.isArray(persisted?.printerAssignments?.kitchen)
          ? persisted.printerAssignments.kitchen
          : [];
        const oldDrawer = Array.isArray(persisted?.printerAssignments?.drawer)
          ? persisted.printerAssignments.drawer
          : [];
        const registerMerged = new Set<string>([...oldRegister, ...oldDrawer]);
        const mergedAssignments: PrinterAssignments = {
          register: [...registerMerged],
          kitchen: oldKitchen,
        };
        const persistedRouting = persisted.printerRouting || {};
        const oldAutoRoles = Array.isArray(persistedRouting.autoPrintRoles)
          ? persistedRouting.autoPrintRoles
          : [];
        const oldManualRoles = Array.isArray(persistedRouting.manualPrintRoles)
          ? persistedRouting.manualPrintRoles
          : [];
        const autoIdsFromRoles = new Set<string>();
        const manualIdsFromRoles = new Set<string>();
        if (oldAutoRoles.includes("register")) {
          for (const id of mergedAssignments.register) autoIdsFromRoles.add(id);
        }
        if (oldAutoRoles.includes("kitchen")) {
          for (const id of mergedAssignments.kitchen) autoIdsFromRoles.add(id);
        }
        if (oldManualRoles.includes("register")) {
          for (const id of mergedAssignments.register)
            manualIdsFromRoles.add(id);
        }
        if (oldManualRoles.includes("kitchen")) {
          for (const id of mergedAssignments.kitchen)
            manualIdsFromRoles.add(id);
        }
        const mergedRouting: PrinterRouting = {
          autoPrintPrinterIds:
            filterValidPrinterIds(persistedRouting.autoPrintPrinterIds).length >
            0
              ? filterValidPrinterIds(persistedRouting.autoPrintPrinterIds)
              : [...autoIdsFromRoles],
          manualPrintPrinterIds:
            filterValidPrinterIds(persistedRouting.manualPrintPrinterIds)
              .length > 0
              ? filterValidPrinterIds(persistedRouting.manualPrintPrinterIds)
              : [...manualIdsFromRoles],
        };
        const mergedProfiles = { ...(persisted.printerProfiles || {}) };
        const mergedMetadata = { ...(persisted.printerMetadata || {}) };
        const now = new Date().toISOString();
        for (const [id, profile] of Object.entries<any>(mergedProfiles)) {
          mergedProfiles[id] = normalizeProfile(profile, now);
          mergedMetadata[id] = {
            ...(mergedMetadata[id] || { printerId: id }),
            printerId: id,
            model: mergedProfiles[id].model,
            recommendation: createPrinterRecommendation(
              null,
              mergedProfiles[id],
              mergedMetadata[id],
            ),
          } as PrinterMetadata;
        }
        const savedBluetoothPrinters = normalizeSavedBluetooth(
          persisted.savedBluetoothPrinters,
        );
        const discoveryTimeout =
          typeof persisted.discoveryTimeout === "number" &&
          Number.isFinite(persisted.discoveryTimeout)
            ? Math.min(120_000, Math.max(3_000, persisted.discoveryTimeout))
            : 10_000;
        const fromSaved = rebuildDiscoveredFromSavedBluetooth(
          savedBluetoothPrinters,
          getInterfaceTypeEnum()?.Bluetooth,
        );
        return {
          ...current,
          ...persisted,
          printerAssignments: mergedAssignments,
          printerRouting: mergedRouting,
          printerProfiles: mergedProfiles,
          printerMetadata: mergedMetadata,
          connectedPrinterIds: Array.isArray(persisted.connectedPrinterIds)
            ? persisted.connectedPrinterIds
            : [],
          savedBluetoothPrinters,
          discoveryTimeout,
          discoveredPrinters: fromSaved,
        };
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

const useGetPrinters = () => usePrintStore((state) => state.discoveredPrinters);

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

const initializeManager = () =>
  usePrintStore.getState().initializeStarManager();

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

const addToPrintQueue = (order: Order, manual = false) =>
  addToPrintQueueAction(usePrintStore, order, manual);

export {
  setOrderInQuestion,
  useGetOrderInQuestion,
  useGetStatus,
  useGetPrinters,
  useGetPrinterAssignments,
  useGetPrinterProfiles,
  useGetPrinterMetadata,
  useGetPrinterRouting,
  useGetConnectedPrinterIds,
  useGetScannedBluetoothPrinters,
  useGetManager,
  useGetError,
  initializeManager,
  printReceipt,
  printTest,
  useGetReceiptRef,
  setPrinterRolesForId,
  setPrinterProfile,
  setPrinterRoutingEnabled,
  refreshPrinterMetadata,
  applyPrinterRecommendation,
  setReceiptReady,
  addToPrintQueue,
};

export default usePrintStore;
