import { PrinterConstants } from "react-native-esc-pos-printer";


// takes in printer and view ref, prints image
async function printStarImage() {

}

// takes in printer and view ref, prints image
async function printEpsonImage() {
  const PrinterConstants = getEpsonPrinterConstants();
  await withEpsonPrinter(targetPrinter as EpsonPrinter, async (printer) => {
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

}

// given a job, routes to the correct component and captures
async function captureView() {

}


/*
the flow will go

1. add order or drawer report to print queue
- each order or drawer report will be paired with one of the receipt styles
- this will also be paired with an automatic or manual flag

so a job consists of
{
data: unknown
receiptStyle
source: "auto" | "manual"
}

2. process print queue
- the print queue will first render the data to its respective component

- the styling will then be applied from the receipt style
- depending on whether the job is automatic or manual, the processor will find the printer with matching conditions
- also depending on the content type, the processor will route to the kitchen or register specific printer

- the processor ultimately has to append a group of printers that are capable of printing the job
- if one of the printers has a category specific flag, there will be a seperate receipt captured that
only renders items of those categories, particularly alcohol

3. at this point, the receipt will be ready to be captured
we will capture it as soon as the useRef settles and flags as available







/*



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


export async function printImageToPrinters(
  uri: string,
  printers: PrinterDevice[],
  getProfile: (id: string) => PrinterProfile,
  printJobKind: PrinterImagePrintJobKind = "unknown",
  options?: ImagePrintOptions,
): Promise<void> {
  const StarXpandCommandClass = getStarXpandCommandClass();
  const starPrinters = printers.filter(
    (printer) => getPrinterProvider(printer) !== "epson",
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
        if (getPrinterProvider(targetPrinter) === "epson") {
          const PrinterConstants = getEpsonPrinterConstants();
          await withEpsonPrinter(targetPrinter as EpsonPrinter, async (printer) => {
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
          const Xpand = StarXpandCommandClass;
          if (!Xpand) {
            throw new Error("Star printer library not available");
          }
          const imageParam = new Xpand.Printer.ImageParameter(
            uri,
            imageWidthDots,
          );
          imageParam.setEffectDiffusion(profile.effectDiffusion);
          imageParam.setThreshold(profile.threshold);
          await withStarPrinter(targetPrinter, async (printer) => {
            const builder = new Xpand.StarXpandCommandBuilder();
            builder.addDocument(
              new Xpand.DocumentBuilder().addPrinter(
                new Xpand.PrinterBuilder()
                  .styleAlignment(Xpand.Printer.Alignment.Center)
                  .actionPrintImage(imageParam)
                  .actionFeedLine(2)
                  .actionCut(Xpand.Printer.CutType.Partial),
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
}*/