import useLogStore from "../../../universal/store/LogStore";
import { trackPosTelemetry } from "../../../universal/utils/trackPosTelemetry";
import { withEpsonPrinter } from "./epsonConnection";
import { buildLastStatus } from "./metadata";
import { derivePrinterCompatState, findPrinterEntry } from "./routing";
import { withStarPrinter } from "./starConnection";
import type { EpsonPrinter, PrintState } from "./types";

type SetPrintState = (
  partial: Partial<PrintState> | ((state: PrintState) => Partial<PrintState>),
) => void;

export async function connectPrinterByIdAction(
  get: () => PrintState,
  set: SetPrintState,
  printerId: string,
): Promise<void> {
  const entry = findPrinterEntry(get().printers, printerId);
  if (!entry) throw new Error("Printer not found");
  useLogStore
    .getState()
    .info(`[PrinterStore] Connecting printer ${printerId}`);
  if (entry.provider === "epson") {
    await withEpsonPrinter(entry.printer as EpsonPrinter, async (printer) => {
      await printer.getStatus?.();
    });
  } else {
    await withStarPrinter(entry.printer, () => Promise.resolve());
  }
  const printers = {
    star: get().printers.star.map((item) =>
      item.id === printerId ? { ...item, connected: true } : item,
    ),
    epson: get().printers.epson.map((item) =>
      item.id === printerId ? { ...item, connected: true } : item,
    ),
  };
  set({ printers, ...derivePrinterCompatState(printers), status: "connected" });
  try {
    await get().refreshPrinterMetadata(printerId);
  } catch (error) {
    useLogStore
      .getState()
      .warn(
        `[PrinterStore] Connected ${printerId} but metadata refresh failed: ${String(error)}`,
      );
  }
}

export function disconnectPrinterByIdAction(
  get: () => PrintState,
  set: SetPrintState,
  printerId: string,
): void {
  const printers = {
    star: get().printers.star.map((item) =>
      item.id === printerId ? { ...item, connected: false } : item,
    ),
    epson: get().printers.epson.map((item) =>
      item.id === printerId ? { ...item, connected: false } : item,
    ),
  };
  set({ printers, ...derivePrinterCompatState(printers) });
  useLogStore
    .getState()
    .info(`[PrinterStore] Disconnected printer ${printerId}`);
}

export async function checkPrinterConnectivityAction(
  get: () => PrintState,
  set: SetPrintState,
): Promise<void> {
  const connectedIds = [...get().connectedPrinterIds];

  if (connectedIds.length === 0) {
    if (get().manager && get().status !== "discovering") {
      void get().discoverStarPrinters();
      void get().discoverEpsonPrinters();
    }
    return;
  }

  for (const id of connectedIds) {
    const entry = findPrinterEntry(get().printers, id);

    if (!entry) {
      useLogStore
        .getState()
        .warn(
          `[PrinterStore] Printer ${id} missing from discovered list — re-discovering`,
        );
      trackPosTelemetry("peripheral", "printer_missing_from_discovery", id);
      set({
        connectedPrinterIds: get().connectedPrinterIds.filter((cid) => cid !== id),
      });
      if (get().manager && get().status !== "discovering") {
        void get().discoverStarPrinters();
        void get().discoverEpsonPrinters();
      }
      continue;
    }

    try {
      let status: any;
      if (entry.provider === "epson") {
        await withEpsonPrinter(entry.printer as EpsonPrinter, async (printer) => {
          status = await printer.getStatus?.();
        });
      } else {
        await withStarPrinter(entry.printer, async (printer) => {
          status = await printer.getStatus();
        });
      }
      const metadata = get().printerMetadata[id] || { printerId: id };
      const nextMetadata = {
        ...metadata,
        lastStatus: status ? buildLastStatus(status) : metadata.lastStatus,
        lastRefreshedAt: new Date().toISOString(),
        lastError: undefined,
      };
      const printers = {
        star: get().printers.star.map((item) =>
          item.id === id ? { ...item, metadata: nextMetadata } : item,
        ),
        epson: get().printers.epson.map((item) =>
          item.id === id ? { ...item, metadata: nextMetadata } : item,
        ),
      };
      set({ printers, ...derivePrinterCompatState(printers) });
    } catch {
      const printers = {
        star: get().printers.star.map((item) =>
          item.id === id ? { ...item, connected: false } : item,
        ),
        epson: get().printers.epson.map((item) =>
          item.id === id ? { ...item, connected: false } : item,
        ),
      };
      set({ printers, ...derivePrinterCompatState(printers) });
      useLogStore
        .getState()
        .error(`[PrinterStore] Printer ${id} unreachable — attempting reconnect`);
      trackPosTelemetry("peripheral", "printer_unreachable", id);
      try {
        await get().connectPrinterById(id);
      } catch (reconnectError) {
        useLogStore
          .getState()
          .warn(
            `[PrinterStore] Reconnect failed for ${id}: ${String(reconnectError)}`,
          );
        trackPosTelemetry(
          "peripheral",
          "printer_reconnect_failed",
          String(reconnectError),
          { printer_id: id },
        );
      }
    }
  }
}
