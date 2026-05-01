import { Platform } from "react-native";
import useLogStore from "../../../universal/store/LogStore";
import { trackPosTelemetry } from "../../../universal/utils/trackPosTelemetry";
import { ensureAndroidLocationServicesEnabled } from "../../utils/androidBlePermissions";
import {
  ensureEpsonDiscoveryAvailable,
  getEpsonDiscoveryPortTypeEnum,
  getEpsonPrintersDiscoveryClass,
  normalizeEpsonPrinter,
} from "./epsonConnection";
import {
  derivePrinterCompatState,
  findPrinterEntry,
  getCompositePrinterId,
  getNativePrinterId,
} from "./routing";
import { createStarDiscoveryManager } from "./starConnection";
import { upsertCollectionEntry, createEntryFromDevice } from "./storeUtils";
import type {
  PrinterDevice,
  PrintState,
  StarPrinter,
} from "./types";

type SetPrintState = (
  partial: Partial<PrintState> | ((state: PrintState) => Partial<PrintState>),
) => void;

/**
 * @function onDiscoverPrinterSuccess
 * @description How to interact with the PrinterStore upon discovery of a printer.
 * @param get - The get function.
 * @param set - The set function.
 * @param printer - The printer that was discovered.
 */
function onDiscoverPrinterSuccess(
  get: () => PrintState,
  set: SetPrintState,
  printer: PrinterDevice,
): void {
  const provider = printer.provider === "epson" ? "epson" : "star";
  const nativeId = getNativePrinterId(printer);
  const printerId = getCompositePrinterId(provider, nativeId);
  if (!printerId) return;

  const existingEntry = findPrinterEntry(get().printers, printerId);
  const entry = createEntryFromDevice(
    {
      ...printer,
      provider,
      zorgoPrinterId: printerId,
    },
    get().printers,
    get().printerAssignments,
    get().printerRouting,
    get().printerProfiles,
    get().printerMetadata,
    get().connectedPrinterIds,
  );
  const printers = upsertCollectionEntry(get().printers, {
    ...entry,
    roles: existingEntry?.roles || entry.roles,
    acceptsAutoPrint: existingEntry?.acceptsAutoPrint || entry.acceptsAutoPrint,
    acceptsManualPrint:
      existingEntry?.acceptsManualPrint || entry.acceptsManualPrint,
    connected: existingEntry?.connected || entry.connected,
  });
  set({ printers, ...derivePrinterCompatState(printers) });
}

/**
 * @function initializeStarManagerAction
 * @description Initialize the Star manager.
 * @param get - The get function.
 * @param set - The set function.
 */
export async function initializeStarManagerAction(
  get: () => PrintState,
  set: SetPrintState,
): Promise<void> {
  const prevHandle = get().discoveryTimeoutHandle;
  if (prevHandle) {
    clearTimeout(prevHandle);
    set({ discoveryTimeoutHandle: null });
  }
  const prevManager = get().manager;
  if (prevManager) {
    try {
      await prevManager.stopDiscovery();
    } catch {
      /* not discovering or already torn down */
    }
    set({ manager: null });
  }

  set({ status: "uninitialized" });
  try {
    const interfaces = get().selectedInterfaces;
    if (!interfaces.length) {
      const message =
        "No Star discovery interfaces configured; check react-native-star-io10 initialization";
      console.error(`[PrinterStore] ${message}`);
      throw new Error(message);
    }
    const newManager = await createStarDiscoveryManager(interfaces);
    set({ manager: newManager, status: "initialized" });

    newManager.discoveryTime = get().discoveryTimeout;
    newManager.onPrinterFound = (printer: StarPrinter) => {
      onDiscoverPrinterSuccess(get, set, {
        ...printer,
        provider: "star",
      } as PrinterDevice);
      set({ status: "discovered" });
    };

    // calls discovery on success of star init
    void get().discoverStarPrinters();
    void get().discoverEpsonPrinters();


  } catch (error) {
    set({ status: "error", error: error as string });
    throw new Error(error as string);
  }
}



// used to automatically discover the first connected printer
async function autoConnectFirstDiscoveredPrinter(
  get: () => PrintState,
): Promise<void> {
  if (get().connectedPrinterIds.length > 0) return;

  const candidateIds = [
    ...get().printers.star.map((entry) => entry.id),
    ...get().printers.epson.map((entry) => entry.id),
  ].filter(Boolean);

  for (const printerId of candidateIds) {
    try {
      await get().connectPrinterById(printerId);
      get().setPrinterRolesForId(printerId, ["register", "kitchen"]);
      get().setPrinterRoutingEnabled("autoPrintPrinterIds", printerId, true);
      get().setPrinterRoutingEnabled("manualPrintPrinterIds", printerId, true);
      useLogStore
        .getState()
        .info(
          `[PrinterStore] Auto-connected and assigned printer ${printerId}`,
        );
      trackPosTelemetry("peripheral", "printer_auto_connected", printerId);
      return;
    } catch (autoConnectErr) {
      useLogStore
        .getState()
        .warn(
          `[PrinterStore] Auto-connect failed for ${printerId}: ${String(autoConnectErr)}`,
        );
      trackPosTelemetry(
        "peripheral",
        "printer_auto_connect_failed",
        String(autoConnectErr),
        { printer_id: printerId },
      );
    }
  }
}

// discovers star printers and appends them to the PrinterStore
export async function discoverStarPrintersAction(
  get: () => PrintState,
  set: SetPrintState,
): Promise<void> {
  const prevHandle = get().discoveryTimeoutHandle;
  if (prevHandle) {
    clearTimeout(prevHandle);
    set({ discoveryTimeoutHandle: null });
  }
  try {
    if (Platform.OS === "android") {
      const locOk = await ensureAndroidLocationServicesEnabled();
      if (!locOk) {
        set({
          status: "error",
          error:
            "Turn on Location (device switch) for Bluetooth printer discovery.",
        });
        return;
      }
    }

    const manager = get().manager;
    if (!manager) throw new Error("Manager not initialized");

    try {
      await manager.stopDiscovery();
    } catch {
      /* no active discovery */
    }

    await manager.startDiscovery();
    set({ status: "discovering" });

    const handle = setTimeout(async () => {
      await manager.stopDiscovery();
      const found =
        get().printers.star.length > 0 || get().printers.epson.length > 0;
      set({
        discoveryTimeoutHandle: null,
        status: found ? "discovered" : "error",
        error: found ? null : "No printers found",
      });

      if (found && get().connectedPrinterIds.length === 0) {
        await autoConnectFirstDiscoveredPrinter(get);
      }
    }, get().discoveryTimeout);
    set({ discoveryTimeoutHandle: handle });
  } catch (error) {
    set({ status: "error", error: error as string });
    throw new Error(error as string);
  }
}


// discovers epson printers and appends them to the PrinterStore
export async function discoverEpsonPrintersAction(
  get: () => PrintState,
  set: SetPrintState,
): Promise<void> {
  try {
    if (Platform.OS === "android") {
      const locOk = await ensureAndroidLocationServicesEnabled();
      if (!locOk) {
        set({
          status: "error",
          error:
            "Turn on Location (device switch) for Epson printer discovery.",
        });
        return;
      }
    }

    ensureEpsonDiscoveryAvailable();
    const PrintersDiscovery = getEpsonPrintersDiscoveryClass();
    const DiscoveryPortType = getEpsonDiscoveryPortTypeEnum();
    const removers: Array<() => void> = [];

    const addRemover = (remove: unknown) => {
      if (typeof remove === "function") {
        removers.push(() => {
          remove();
        });
      } else if (
        remove &&
        typeof (remove as { remove?: unknown }).remove === "function"
      ) {
        removers.push(() => {
          (remove as { remove: () => void }).remove();
        });
      }
    };

    const cleanup = () => {
      for (const remove of removers) {
        try {
          remove();
        } catch {
          /* listener already removed */
        }
      }
    };

    const allPortsFilter =
      DiscoveryPortType?.PORTTYPE_ALL != null
        ? { portType: DiscoveryPortType.PORTTYPE_ALL }
        : undefined;

    try {
      await PrintersDiscovery.stop?.();
    } catch {
      /* no active Epson discovery */
    }

    await new Promise<void>((resolve, reject) => {
      const timeoutHandle = setTimeout(() => {
        cleanup();
        resolve();
      }, get().discoveryTimeout + 500);

      addRemover(
        PrintersDiscovery.onDiscovery((devices: any[]) => {
          for (const device of devices || []) {
            const printer = normalizeEpsonPrinter(device);
            if (printer) onDiscoverPrinterSuccess(get, set, printer);
          }
          if ((devices || []).length > 0) set({ status: "discovered" });
        }),
      );

      addRemover(
        PrintersDiscovery.onStatusChange((status: string) => {
          if (status === "discovering") set({ status: "discovering" });
          if (status === "inactive") {
            clearTimeout(timeoutHandle);
            cleanup();
            resolve();
          }
        }),
      );

      addRemover(
        PrintersDiscovery.onError((error: unknown) => {
          clearTimeout(timeoutHandle);
          cleanup();
          reject(error);
        }),
      );

      PrintersDiscovery.start({
        timeout: get().discoveryTimeout,
        filterOption: allPortsFilter,
      });
    });

    if (
      (get().printers.star.length > 0 || get().printers.epson.length > 0) &&
      get().connectedPrinterIds.length === 0
    ) {
      await autoConnectFirstDiscoveredPrinter(get);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    useLogStore
      .getState()
      .warn(`[PrinterStore] Epson discovery failed: ${message}`);
    if (get().printers.star.length === 0 && get().printers.epson.length === 0) {
      set({ status: "error", error: message });
    }
  }
}
