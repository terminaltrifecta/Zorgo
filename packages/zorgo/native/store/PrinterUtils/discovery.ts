import { Platform } from "react-native";
import useLogStore from "../../../universal/store/LogStore";
import { trackPosTelemetry } from "../../../universal/utils/trackPosTelemetry";
import { ensureAndroidLocationServicesEnabled } from "../../utils/androidBlePermissions";
import { buildConnectionDetail } from "./metadata";
import { createPrinterRecommendation, getDefaultProfile } from "./profiles";
import { getPrinterId } from "./routing";
import { createStarDiscoveryManager } from "./starConnection";
import type { PrintState, StarPrinter } from "./types";

type SetPrintState = (
  partial: Partial<PrintState> | ((state: PrintState) => Partial<PrintState>),
) => void;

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
      const existing = get().discoveredPrinters;
      const isDuplicate = existing.some(
        (p) =>
          p?.connectionSettings?.identifier ===
          printer?.connectionSettings?.identifier,
      );
      if (!isDuplicate) {
        const printerId = getPrinterId(printer);
        const nextProfiles = { ...get().printerProfiles };
        const nextMetadata = { ...get().printerMetadata };
        if (printerId && !nextProfiles[printerId]) {
          nextProfiles[printerId] = getDefaultProfile(printer);
        } else if (printerId) {
          nextProfiles[printerId] = {
            ...nextProfiles[printerId],
            model: printer?.information?.model || nextProfiles[printerId].model,
          };
        }
        if (printerId) {
          nextMetadata[printerId] = {
            ...nextMetadata[printerId],
            printerId,
            model: printer?.information?.model,
            emulation: String(printer?.information?.emulation || ""),
            interfaceType: String(printer?.connectionSettings?.type || ""),
            connectionIdentifier: String(
              printer?.connectionSettings?.identifier || "",
            ),
            connectionDetail: buildConnectionDetail(printer?.information),
            recommendation: createPrinterRecommendation(
              printer,
              nextProfiles[printerId],
              nextMetadata[printerId],
            ),
          };
        }
        set({
          discoveredPrinters: [...existing, printer],
          printerProfiles: nextProfiles,
          printerMetadata: nextMetadata,
        });
      }
      set({ status: "discovered" });
    };

    get().discoverStarPrinters();
  } catch (error) {
    set({ status: "error", error: error as string });
    throw new Error(error as string);
  }
}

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
      const found = get().discoveredPrinters.length > 0;
      set({
        discoveryTimeoutHandle: null,
        status: found ? "discovered" : "error",
        error: found ? null : "No printers found",
      });

      if (found && get().connectedPrinterIds.length === 0) {
        const firstPrinter = get().discoveredPrinters[0];
        const firstId = firstPrinter ? getPrinterId(firstPrinter) : null;
        if (firstId) {
          try {
            await get().connectPrinterById(firstId);
            get().setPrinterRolesForId(firstId, ["register", "kitchen"]);
            set({
              printerRouting: {
                autoPrintPrinterIds: [firstId],
                manualPrintPrinterIds: [firstId],
              },
            });
            useLogStore
              .getState()
              .info(
                `[PrinterStore] Auto-connected and assigned printer ${firstId}`,
              );
            trackPosTelemetry("peripheral", "printer_auto_connected", firstId);
          } catch (autoConnectErr) {
            useLogStore
              .getState()
              .warn(
                `[PrinterStore] Auto-connect failed for ${firstId}: ${String(autoConnectErr)}`,
              );
            trackPosTelemetry(
              "peripheral",
              "printer_auto_connect_failed",
              String(autoConnectErr),
              { printer_id: firstId },
            );
          }
        }
      }
    }, get().discoveryTimeout);
    set({ discoveryTimeoutHandle: handle });
  } catch (error) {
    set({ status: "error", error: error as string });
    throw new Error(error as string);
  }
}
