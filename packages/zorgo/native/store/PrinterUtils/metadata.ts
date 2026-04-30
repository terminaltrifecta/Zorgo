import useLogStore from "../../../universal/store/LogStore";
import { createPrinterRecommendation } from "./profiles";
import { getPrinterId } from "./routing";
import { withStarPrinter } from "./starConnection";
import type { PrinterMetadata, PrintState } from "./types";

export function buildConnectionDetail(
  info: any,
): Record<string, string | undefined> {
  return {
    ipAddress: info?.detail?.lan?.ipAddress,
    macAddress: info?.detail?.lan?.macAddress,
    bluetoothAddress:
      info?.detail?.bluetooth?.address || info?.detail?.bluetoothLE?.address,
    bluetoothName:
      info?.detail?.bluetooth?.deviceName ||
      info?.detail?.bluetoothLE?.deviceName,
    usbPortName: info?.detail?.usb?.portName,
    serialNumber:
      info?.detail?.bluetooth?.serialNumber ||
      info?.detail?.usb?.productSerialNumber,
  };
}

export function buildLastStatus(
  status: any,
): Record<string, boolean | number | string | undefined> {
  return {
    hasError: status?.hasError,
    coverOpen: status?.coverOpen,
    paperEmpty: status?.paperEmpty,
    paperNearEmpty: status?.paperNearEmpty,
    drawerOpenCloseSignal: status?.drawerOpenCloseSignal,
    printUnitOpen: status?.detail?.printUnitOpen,
    paperJamError: status?.detail?.paperJamError,
    cutterError: status?.detail?.cutterError,
    detectedPaperWidth: status?.detail?.detectedPaperWidth,
  };
}

export async function refreshPrinterMetadataAction(
  get: () => PrintState,
  set: (partial: Partial<PrintState>) => void,
  printerId: string,
): Promise<void> {
  const printer = get().discoveredPrinters.find(
    (p: any) => getPrinterId(p) === printerId,
  );
  if (!printer) throw new Error("Printer not found");
  useLogStore
    .getState()
    .info(`[PrinterStore] Refreshing metadata for ${printerId}`);
  try {
    await withStarPrinter(printer, async (connectedPrinter) => {
      const status = await connectedPrinter.getStatus();
      let firmwareCurrentVersion: string | undefined;
      let firmwareLatestVersion: string | undefined;
      let firmwareIsUpdatable: boolean | undefined;
      try {
        const firmware = connectedPrinter.setting?.firmware;
        if (firmware) {
          firmwareCurrentVersion = await firmware.getCurrentVersion();
          await firmware.checkVersions();
          firmwareLatestVersion = firmware.latestVersion;
          firmwareIsUpdatable = firmware.isUpdatable;
        }
      } catch (firmwareError) {
        useLogStore
          .getState()
          .warn(
            `[PrinterStore] Firmware lookup failed for ${printerId}: ${String(firmwareError)}`,
          );
      }
      const mergedMetadata: PrinterMetadata = {
        ...(get().printerMetadata[printerId] || { printerId }),
        printerId,
        model: connectedPrinter.information?.model || printer?.information?.model,
        emulation: String(connectedPrinter.information?.emulation || ""),
        detectedPaperWidth: status?.detail?.detectedPaperWidth,
        interfaceType: String(printer?.connectionSettings?.type || ""),
        connectionIdentifier: String(
          printer?.connectionSettings?.identifier || printerId,
        ),
        connectionDetail: buildConnectionDetail(connectedPrinter.information),
        firmwareCurrentVersion,
        firmwareLatestVersion,
        firmwareIsUpdatable,
        lastStatus: buildLastStatus(status),
        lastRefreshedAt: new Date().toISOString(),
        lastError: undefined,
      };
      mergedMetadata.recommendation = createPrinterRecommendation(
        printer,
        get().getPrinterProfile(printerId),
        mergedMetadata,
      );
      set({
        printerMetadata: {
          ...get().printerMetadata,
          [printerId]: mergedMetadata,
        },
      });
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    set({
      printerMetadata: {
        ...get().printerMetadata,
        [printerId]: {
          ...(get().printerMetadata[printerId] || { printerId }),
          lastError: message,
          lastRefreshedAt: new Date().toISOString(),
        },
      },
    });
    useLogStore
      .getState()
      .error(`[PrinterStore] Metadata refresh failed for ${printerId}: ${message}`);
    throw error;
  }
}
