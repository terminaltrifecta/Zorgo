import useLogStore from "../../../universal/store/LogStore";
import { withEpsonPrinter } from "./epsonConnection";
import { createPrinterRecommendation } from "./profiles";
import { derivePrinterCompatState, findPrinterEntry } from "./routing";
import { withStarPrinter } from "./starConnection";
import type {
  EpsonPrinter,
  PrinterInformationDetailAugmented,
  PrinterInformationForConnectionDetail,
  PrinterMetadata,
  PrinterStatusLike,
  PrintState,
  PrinterDevice,
} from "./types";

/*
this file holds functions we use to normalize printer data between providers
making it easy to use functions on both types without worrying about
their particularities.

 */
export function buildConnectionDetail(
  info: PrinterInformationForConnectionDetail,
): Record<string, string | undefined> {
  const detail = info?.detail as PrinterInformationDetailAugmented | undefined;
  if (detail && "epson" in detail && detail.epson) {
    const e = detail.epson;
    return {
      ipAddress: e.ipAddress,
      macAddress: e.macAddress,
      bluetoothAddress: e.bdAddress,
      bluetoothName: info?.model as string | undefined,
      usbPortName: String(e.target || "").startsWith("USB:")
        ? e.target
        : undefined,
      serialNumber: undefined,
    };
  }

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
  status: PrinterStatusLike | null | undefined,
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
  const entry = findPrinterEntry(get().printers, printerId);
  if (!entry) throw new Error("Printer not found");
  const printer = entry.printer;
  useLogStore
    .getState()
    .info(`[PrinterStore] Refreshing metadata for ${printerId}`);
  try {
    const updateMetadata = (
      connectedPrinter: PrinterDevice,
      status: PrinterStatusLike | undefined,
      firmware?: Pick<
        PrinterMetadata,
        "firmwareCurrentVersion" | "firmwareLatestVersion" | "firmwareIsUpdatable"
      >,
    ) => {
      const mergedMetadata: PrinterMetadata = {
        ...(entry.metadata || { printerId }),
        printerId,
        model: connectedPrinter.information?.model || printer?.information?.model,
        emulation: String(connectedPrinter.information?.emulation || ""),
        detectedPaperWidth: status?.detail?.detectedPaperWidth,
        interfaceType: String(printer?.connectionSettings?.type || ""),
        connectionIdentifier: String(
          printer?.connectionSettings?.identifier || printerId,
        ),
        connectionDetail: buildConnectionDetail(
          connectedPrinter.information || printer.information,
        ),
        ...firmware,
        lastStatus: buildLastStatus(status),
        lastRefreshedAt: new Date().toISOString(),
        lastError: undefined,
      };
      mergedMetadata.recommendation = createPrinterRecommendation(
        printer,
        get().getPrinterProfile(printerId),
        mergedMetadata,
      );
      const printers = {
        star: get().printers.star.map((item) =>
          item.id === printerId ? { ...item, metadata: mergedMetadata } : item,
        ),
        epson: get().printers.epson.map((item) =>
          item.id === printerId ? { ...item, metadata: mergedMetadata } : item,
        ),
      };
      set({ printers, ...derivePrinterCompatState(printers) });
    };

    if (entry.provider === "epson") {
      await withEpsonPrinter(printer as EpsonPrinter, async (connectedPrinter) => {
        const status = await connectedPrinter.getStatus?.();
        updateMetadata(
          { ...connectedPrinter, information: printer.information },
          status,
        );
      });
    } else {
      await withStarPrinter(printer, async (connectedPrinter) => {
        const status = await connectedPrinter.getStatus();
        let firmware: Pick<
          PrinterMetadata,
          | "firmwareCurrentVersion"
          | "firmwareLatestVersion"
          | "firmwareIsUpdatable"
        > = {};
        try {
          const starFirmware = connectedPrinter.setting?.firmware;
          if (starFirmware) {
            firmware.firmwareCurrentVersion =
              await starFirmware.getCurrentVersion();
            await starFirmware.checkVersions();
            firmware.firmwareLatestVersion = starFirmware.latestVersion;
            firmware.firmwareIsUpdatable = starFirmware.isUpdatable;
          }
        } catch (firmwareError) {
          useLogStore
            .getState()
            .warn(
              `[PrinterStore] Firmware lookup failed for ${printerId}: ${String(firmwareError)}`,
            );
        }
        updateMetadata(connectedPrinter, status, firmware);
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const failedMetadata = {
      ...(entry.metadata || { printerId }),
      lastError: message,
      lastRefreshedAt: new Date().toISOString(),
    };
    const printers = {
      star: get().printers.star.map((item) =>
        item.id === printerId ? { ...item, metadata: failedMetadata } : item,
      ),
      epson: get().printers.epson.map((item) =>
        item.id === printerId ? { ...item, metadata: failedMetadata } : item,
      ),
    };
    set({ printers, ...derivePrinterCompatState(printers) });
    useLogStore
      .getState()
      .error(`[PrinterStore] Metadata refresh failed for ${printerId}: ${message}`);
    throw error;
  }
}
