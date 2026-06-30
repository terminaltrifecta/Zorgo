import { create } from "zustand";
import {
  PrintJob,
  DrawerReportData,
  MonthlyReportData,
  PrintOrderRequest,
  PrintDrawerReportRequest,
  PrintMonthlyReportRequest,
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



export interface PrintState {

  initialize: (franchiseId?: number) => Promise<void>;

  printers: Map<string, Printer>; // string is printer id

  addPrinter: (printer: Printer) => void;

  discoverPrinters: () => Promise<void>;

  connectPrinter: (printerId: string) => Promise<void>;

  disconnectPrinter: (printerId: string) => Promise<void>;

  disconnectAllPrinters: () => Promise<void>;

  reconcilePrinters: () => Promise<void>;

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

  requestPrinterJob: (request: PrintOrderRequest | PrintDrawerReportRequest | PrintMonthlyReportRequest | PrinterActionRequest) => void;

}

export type SetPrintState = (
  partial: Partial<PrintState> | ((state: PrintState) => Partial<PrintState>),
) => void;



const usePrintStore = create<PrintState>()(
  persist(
    immer((set, get) => ({
      // --- State ---

      // initializes star manager
      initialize: async (_franchiseId?: number) => {
        enableMapSet();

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

          if (result.success) {
            const configKey = `${storedPrinter.provider}:${printerId}`;
            state.savedPrinterConfigs[configKey] = {
              ...(state.savedPrinterConfigs[configKey] ?? {}),
              wasConnected: true,
              model: storedPrinter.info.model.value ? String(storedPrinter.info.model.value) : undefined,
            };
          }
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

          console.log(`[PrinterStore] printer ${result.success ? "disconnected" : "failed to disconnect"}`, {
            printerId,
            name: storedPrinter.name,
            provider: storedPrinter.provider,
            error: storedPrinter.info.error.value,
          });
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

      reconcilePrinters: async () => {
        // Re-discover, then compare discovered set against savedPrinterConfigs.wasConnected.
        // Auto-connect printers that reappeared; surface an error for ones that vanished.
        await get().discoverPrinters();

        const { printers, savedPrinterConfigs } = get();

        const knownConnectedKeys = new Set(
          Object.entries(savedPrinterConfigs)
            .filter(([, cfg]) => cfg.wasConnected)
            .map(([key]) => key)
        );

        const discoveredKeys = new Set(
          Array.from(printers.values()).map((p) => `${p.provider}:${p.id}`)
        );

        const reconnectTargets = Array.from(printers.values()).filter((p) => {
          const key = `${p.provider}:${p.id}`;
          return knownConnectedKeys.has(key) && !p.info.isConnnected.value;
        });

        const vanishedKeys = Array.from(knownConnectedKeys).filter((key) => !discoveredKeys.has(key));

        // Fallback: for printers whose key vanished (e.g. Star LAN IP changed), try to match
        // a newly discovered printer by provider + model. If found, migrate the saved config
        // to the new key and reconnect. Ambiguous if multiple printers share the same model.
        const modelFallbackTargets: Printer[] = [];
        for (const vanishedKey of vanishedKeys) {
          const cfg = savedPrinterConfigs[vanishedKey];
          if (!cfg?.model) continue;
          const [vanishedProvider] = vanishedKey.split(":");
          const match = Array.from(printers.values()).find(
            (p) =>
              p.provider === vanishedProvider &&
              p.info.model.value === cfg.model &&
              !discoveredKeys.has(`${p.provider}:${p.id}`) === false && // only newly discovered
              !knownConnectedKeys.has(`${p.provider}:${p.id}`) &&
              !p.info.isConnnected.value
          );
          if (match) {
            console.log(`[reconcilePrinters] printer identifier changed — migrating saved config`, {
              vanishedKey,
              newKey: `${match.provider}:${match.id}`,
              model: cfg.model,
            });
            set((state) => {
              state.savedPrinterConfigs[`${match.provider}:${match.id}`] = { ...cfg };
              delete state.savedPrinterConfigs[vanishedKey];
            });
            modelFallbackTargets.push(match);
          } else {
            console.error(`[reconcilePrinters] previously connected printer did not appear in discovery — it may have gone offline or changed its identifier`, {
              key: vanishedKey,
              model: cfg.model ?? "unknown",
            });
          }
        }

        await Promise.allSettled([
          ...reconnectTargets.map((p) => get().connectPrinter(p.id)),
          ...modelFallbackTargets.map((p) => get().connectPrinter(p.id)),
        ]);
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
          const existing = state.savedPrinterConfigs[configKey];
          state.savedPrinterConfigs[configKey] = {
            ...configurable,
            wasConnected: existing?.wasConnected,
            model: existing?.model,
          };
        });
      },

      savedPrinterConfigs: {} as Record<string, PersistedPrinterConfig>,

      discoveredPrinters: { star: [], epson: [] },

      StarManager: null,
      EpsonManager: null,

      discoveryTimeout: 10000,
      status: "uninitialized",
      error: null,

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
                // ponytail: shallow-spread each field so no draft proxy refs leak into the class instance
                (Object.keys(saved) as (keyof typeof saved)[]).forEach((key) => {
                  const field = saved[key];
                  (printer.info as any)[key] = field !== null && typeof field === "object" ? { ...field } : field;
                });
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

      requestPrinterJob: (request: PrintOrderRequest | PrintDrawerReportRequest | PrintMonthlyReportRequest | PrinterActionRequest) => {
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
      version: 13,
      migrate: (persisted, fromVersion) => {
        const state = persisted as { savedPrinterConfigs?: Record<string, Record<string, unknown>> };
        const configs = state.savedPrinterConfigs;

        if (fromVersion < 12 && configs) {
          for (const key of Object.keys(configs)) {
            const cfg = configs[key];
            if (!cfg) continue;
            const isKitchenPrinter = cfg.isKitchenPrinter as { value?: boolean } | undefined;
            cfg.receiptType = {
              name: "receiptType",
              type: "select",
              value: (isKitchenPrinter?.value ?? true) ? "kitchen" : "merchant",
              options: ["kitchen", "merchant", "customer"],
            };
            delete cfg.isKitchenPrinter;
            delete cfg.isRegisterPrinter;
          }
        }

        if (fromVersion < 13 && configs) {
          for (const key of Object.keys(configs)) {
            const cfg = configs[key];
            if (!cfg) continue;
            // Any config that existed before wasConnected was tracked was saved
            // via updatePrinter, which only runs after a printer was interacted with.
            // Treat all of them as previously connected.
            cfg.wasConnected = true;
          }
        }

        return persisted as PrintState;
      },
      partialize: (state) => ({
        savedPrinterConfigs: state.savedPrinterConfigs,
      }),
    },
  ),
);

// --- Exported hooks and actions ---

export const requestPrintJob = (request: PrintOrderRequest | PrintDrawerReportRequest | PrintMonthlyReportRequest | PrinterActionRequest) =>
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

export function printMonthlyReport(report: MonthlyReportData) {
  usePrintStore.getState().requestPrinterJob({
    requestType: "PrintMonthlyReportRequest",
    report,
    source: "manual",
  });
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