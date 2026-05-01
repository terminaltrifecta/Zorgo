import { Platform } from "react-native";
import type { Order } from "../../../universal/interfaces";
import useLogStore from "../../../universal/store/LogStore";
import testOrderJson from "../../../universal/utils/testOrder.json";
import { buildPosSignal } from "../../utils/posHealthChecks";
import { captureView } from "./capture";
import {
  flattenPrinterCollections,
  getConnectedPrinters,
  getPrinterId,
} from "./routing";
import { getEpsonPrinterConstants, withEpsonPrinter } from "./epsonConnection";
import type {
  DrawerReportData,
  ImagePrintOptions,
  PrinterDevice,
  PrinterImagePrintJobKind,
  PrinterProfile,
  PrinterRole,
  PrintState,
} from "./types";
import {
  getStarXpandCommandClass,
  withStarPrinter,
} from "./starConnection";

const PRINT_JOB_TIMEOUT_MS = 15_000;

// makes a timeout
async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string,
): Promise<T> {
  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

  const timeoutPromise = new Promise<T>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      const timeoutError = new Error(timeoutMessage);
      timeoutError.name = "TimeoutError";
      reject(timeoutError);
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
    }
  }
}

/**
 * 
 * @param uri - reference to component image you wish to print
 * @param printers - where the image is being printed to
 * @param getProfile - profile of the receipt
 * @param printJobKind - type of print job you are printing (receipt, report, test, etc.)
 * @param options - additional options for the print job
 */
export async function printImageToPrinters(
  uri: string,
  printers: PrinterDevice[],
  getProfile: (id: string) => PrinterProfile,
  printJobKind: PrinterImagePrintJobKind = "unknown",
  options?: ImagePrintOptions,
): Promise<void> {
  const StarXpandCommandClass = getStarXpandCommandClass();
  const starPrinters = printers.filter(
    (printer) => printer.provider !== "epson",
  );
  if (starPrinters.length > 0 && !StarXpandCommandClass)
    throw new Error("Star printer library not available");

  await Promise.all(
    printers.map(async (targetPrinter) => {
      const printerId = getPrinterId(targetPrinter);
      void useLogStore.getState().trackHealthSignal(
        buildPosSignal("printer_job_started", {
          details: {
            printer_id: printerId,
            job_kind: printJobKind,
            ...(options?.orderId ? { order_id: options.orderId } : {}),
          },
          diagnosticRunId: options?.diagnosticContext?.diagnostic_run_id,
          diagnosticCommandId:
            options?.diagnosticContext?.diagnostic_command_id,
          deviceId: options?.diagnosticContext?.device_id,
          commandType: options?.diagnosticContext?.command_type,
        }),
      );
      useLogStore
        .getState()
        .info(`[PrinterStore] Starting ${printJobKind} for printer ${printerId}`);
      const profile = getProfile(printerId);
      const imageWidthDots = Math.max(
        1,
        Math.round((profile.printableWidthMm / 25.4) * profile.dpi),
      );

      try {
        if (targetPrinter.provider === "epson") {
          const PrinterConstants = getEpsonPrinterConstants();
          await withEpsonPrinter(targetPrinter as any, async (printer) => {
            await printer.addImage({
              source: { uri },
              width: imageWidthDots,
            });
            await printer.addFeedLine?.(2);
            await printer.addCut?.(PrinterConstants?.CUT_FEED);
            await withTimeout(
              printer.sendData(),
              PRINT_JOB_TIMEOUT_MS,
              `Printer ${printerId || "unknown"} timed out`,
            );
          });
        } else {
          const imageParam = new StarXpandCommandClass.Printer.ImageParameter(
            uri,
            imageWidthDots,
          );
          imageParam.setEffectDiffusion(profile.effectDiffusion);
          imageParam.setThreshold(profile.threshold);
          await withStarPrinter(targetPrinter, async (printer) => {
            const builder = new StarXpandCommandClass.StarXpandCommandBuilder();
            builder.addDocument(
              new StarXpandCommandClass.DocumentBuilder().addPrinter(
                new StarXpandCommandClass.PrinterBuilder()
                  .styleAlignment(StarXpandCommandClass.Printer.Alignment.Center)
                  .actionPrintImage(imageParam)
                  .actionFeedLine(2)
                  .actionCut(StarXpandCommandClass.Printer.CutType.Partial),
              ),
            );
            const commands = await builder.getCommands();
            await withTimeout(
              printer.print(commands),
              PRINT_JOB_TIMEOUT_MS,
              `Printer ${printerId || "unknown"} timed out`,
            );
          });
        }
        void useLogStore.getState().trackHealthSignal(
          buildPosSignal("printer_job_succeeded", {
            details: {
              printer_id: printerId,
              job_kind: printJobKind,
              ...(options?.orderId ? { order_id: options.orderId } : {}),
            },
            diagnosticRunId: options?.diagnosticContext?.diagnostic_run_id,
            diagnosticCommandId:
              options?.diagnosticContext?.diagnostic_command_id,
            deviceId: options?.diagnosticContext?.device_id,
            commandType: options?.diagnosticContext?.command_type,
          }),
        );
        useLogStore
          .getState()
          .info(
            `[PrinterStore] Completed ${printJobKind} for printer ${printerId}`,
          );
        void useLogStore.getState().trackHealthSignal(
          buildPosSignal("printer_last_print_recorded", {
            resultOverride: "success",
            details: {
              printer_id: printerId,
              job_kind: printJobKind,
              ...(options?.orderId ? { order_id: options.orderId } : {}),
            },
            diagnosticRunId: options?.diagnosticContext?.diagnostic_run_id,
            diagnosticCommandId:
              options?.diagnosticContext?.diagnostic_command_id,
            deviceId: options?.diagnosticContext?.device_id,
            commandType: options?.diagnosticContext?.command_type,
          }),
        );
      } catch (error) {
        const failureReason =
          error instanceof Error ? error.message : String(error);
        if (error instanceof Error && error.name === "TimeoutError") {
          void useLogStore.getState().trackHealthSignal(
            buildPosSignal("printer_job_timed_out", {
              failureReason,
              details: {
                printer_id: printerId,
                job_kind: printJobKind,
                ...(options?.orderId ? { order_id: options.orderId } : {}),
              },
              diagnosticRunId: options?.diagnosticContext?.diagnostic_run_id,
              diagnosticCommandId:
                options?.diagnosticContext?.diagnostic_command_id,
              deviceId: options?.diagnosticContext?.device_id,
              commandType: options?.diagnosticContext?.command_type,
            }),
          );
          void useLogStore.getState().trackHealthSignal(
            buildPosSignal("printer_last_print_recorded", {
              resultOverride: "timeout",
              failureReason,
              details: {
                printer_id: printerId,
                job_kind: printJobKind,
                ...(options?.orderId ? { order_id: options.orderId } : {}),
              },
              diagnosticRunId: options?.diagnosticContext?.diagnostic_run_id,
              diagnosticCommandId:
                options?.diagnosticContext?.diagnostic_command_id,
              deviceId: options?.diagnosticContext?.device_id,
              commandType: options?.diagnosticContext?.command_type,
            }),
          );
        } else {
          void useLogStore.getState().trackHealthSignal(
            buildPosSignal("printer_job_failed", {
              failureReason,
              details: {
                printer_id: printerId,
                job_kind: printJobKind,
                ...(options?.orderId ? { order_id: options.orderId } : {}),
              },
              diagnosticRunId: options?.diagnosticContext?.diagnostic_run_id,
              diagnosticCommandId:
                options?.diagnosticContext?.diagnostic_command_id,
              deviceId: options?.diagnosticContext?.device_id,
              commandType: options?.diagnosticContext?.command_type,
            }),
          );
          void useLogStore.getState().trackHealthSignal(
            buildPosSignal("printer_last_print_recorded", {
              resultOverride: "failure",
              failureReason,
              details: {
                printer_id: printerId,
                job_kind: printJobKind,
                ...(options?.orderId ? { order_id: options.orderId } : {}),
              },
              diagnosticRunId: options?.diagnosticContext?.diagnostic_run_id,
              diagnosticCommandId:
                options?.diagnosticContext?.diagnostic_command_id,
              deviceId: options?.diagnosticContext?.device_id,
              commandType: options?.diagnosticContext?.command_type,
            }),
          );
        }
        useLogStore
          .getState()
          .error(
            `[PrinterStore] ${printJobKind} failed for ${printerId}: ${failureReason}`,
          );
        throw error;
      }
    }),
  );
}

// take a viewshot of a view
export async function captureReceiptAction(
  get: () => PrintState,
): Promise<string> {
  if (Platform.OS === "web") return "";
  return captureView(
    () => get().receiptRef,
    () => get().receiptReady,
  );
}

// i dont know what this does - will clean up this file
export async function printReceiptAction(
  get: () => PrintState,
  role: PrinterRole = "register",
  printerIdOverride?: string,
): Promise<void> {
  if (Platform.OS === "web") return;

  const overridePrinter = printerIdOverride
    ? flattenPrinterCollections(get().printers).find(
      (printer) => getPrinterId(printer) === printerIdOverride,
    )
    : null;
  const targetPrinters = overridePrinter
    ? [overridePrinter]
    : get().getPrintersForRole(role);

  if (targetPrinters.length === 0) {
    await get().captureReceipt();
    throw new Error("No printer selected");
  }

  const uri = await get().captureReceipt();
  await printImageToPrinters(
    uri,
    targetPrinters,
    get().getPrinterProfile,
    "receipt_manual",
  );
}

// print a drawer report
export async function printDrawerReportAction(
  get: () => PrintState,
  set: (partial: Partial<PrintState>) => void,
  data: DrawerReportData,
): Promise<void> {
  if (Platform.OS === "web") return;
  set({ drawerReportData: data, drawerReportReady: false });
  try {
    const uri = await captureView(
      () => get().drawerReportRef,
      () => get().drawerReportReady,
    );

    const targetPrinters = get().getPrintersForRole("register");
    if (targetPrinters.length === 0) throw new Error("No printer selected");
    await printImageToPrinters(
      uri,
      targetPrinters,
      get().getPrinterProfile,
      "drawer_report",
    );
  } finally {
    set({ drawerReportData: null });
  }
}

// test print
export async function printTestAction(
  get: () => PrintState,
  set: (partial: Partial<PrintState>) => void,
  printerId?: string,
): Promise<void> {
  if (Platform.OS === "web") return;

  const testOrder = testOrderJson as unknown as Order;
  const targetPrinters = getConnectedPrinters(
    flattenPrinterCollections(get().printers),
    get().connectedPrinterIds,
  ).filter((printer) => {
    const id = getPrinterId(printer);
    return printerId ? id === printerId : true;
  });

  if (targetPrinters.length === 0) throw new Error("No connected printers");
  set({ orderInQuestion: testOrder, receiptTypeInQuestion: null, receiptReady: false });

  try {
    const uri = await get().captureReceipt();
    await printImageToPrinters(
      uri,
      targetPrinters,
      get().getPrinterProfile,
      "test_print",
    );
  } finally {
    set({ orderInQuestion: null, receiptTypeInQuestion: null });
  }
}
