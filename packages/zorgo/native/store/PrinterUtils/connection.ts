import useLogStore from "../../../universal/store/LogStore";
import { trackPosTelemetry } from "../../../universal/utils/trackPosTelemetry";
import { getPrinterId } from "./routing";
import { withStarPrinter } from "./starConnection";
import type { PrintState } from "./types";

type SetPrintState = (
  partial: Partial<PrintState> | ((state: PrintState) => Partial<PrintState>),
) => void;

export async function connectPrinterByIdAction(
  get: () => PrintState,
  set: SetPrintState,
  printerId: string,
): Promise<void> {
  const printer = get().discoveredPrinters.find(
    (p: any) => getPrinterId(p) === printerId,
  );
  if (!printer) throw new Error("Printer not found");
  useLogStore
    .getState()
    .info(`[PrinterStore] Connecting printer ${printerId}`);
  await withStarPrinter(printer, () => Promise.resolve());
  const connected = new Set(get().connectedPrinterIds);
  connected.add(printerId);
  set({ connectedPrinterIds: [...connected], status: "connected" });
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
  const connected = new Set(get().connectedPrinterIds);
  connected.delete(printerId);
  set({ connectedPrinterIds: [...connected] });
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
    }
    return;
  }

  for (const id of connectedIds) {
    const printer = get().discoveredPrinters.find(
      (p: any) => getPrinterId(p) === id,
    );

    if (!printer) {
      useLogStore
        .getState()
        .warn(
          `[PrinterStore] Printer ${id} missing from discovered list — re-discovering`,
        );
      trackPosTelemetry("peripheral", "printer_missing_from_discovery", id);
      set({
        connectedPrinterIds: get().connectedPrinterIds.filter(
          (cid) => cid !== id,
        ),
      });
      if (get().manager && get().status !== "discovering") {
        void get().discoverStarPrinters();
      }
      continue;
    }

    try {
      await withStarPrinter(printer, async (p) => {
        await p.getStatus();
      });
      const metadata = get().printerMetadata[id] || { printerId: id };
      set({
        printerMetadata: {
          ...get().printerMetadata,
          [id]: {
            ...metadata,
            lastRefreshedAt: new Date().toISOString(),
            lastError: undefined,
          },
        },
      });
    } catch {
      const remaining = get().connectedPrinterIds.filter(
        (connectedId) => connectedId !== id,
      );
      set({ connectedPrinterIds: remaining });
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
