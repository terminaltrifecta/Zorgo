import type { Order } from "../../../universal/interfaces";
import useLogStore from "../../../universal/store/LogStore";
import { buildPosSignal } from "../../utils/posHealthChecks";
import { printImageToPrinters } from "./imagePrinting";
import { getPrinterId } from "./routing";
import type { PrintJobSource, PrintState } from "./types";

const PRINTED_ORDER_IDS_MAX = 500;

type StoreLike = {
  getState: () => PrintState;
  setState: (
    partial:
      | Partial<PrintState>
      | ((state: PrintState) => Partial<PrintState>),
  ) => void;
};

/*
processes the print queue by iterating over the queue and printing the orders
*/
export async function processPrintQueueAction(
  get: () => PrintState,
  set: StoreLike["setState"],
): Promise<void> {
  let acquired = false;
  set((state) => {
    if (state.isProcessing) return state;
    acquired = true;
    return { isProcessing: true };
  });
  if (!acquired) return;

  try {
    while (get().printJobQueue.length > 0) {
      const currentItem = get().printJobQueue[0];
      const currentOrder = currentItem.order;
      const diagnosticContext = useLogStore
        .getState()
        .getDiagnosticOrderContext(currentOrder.order_id);
      void useLogStore.getState().trackHealthSignal(
        buildPosSignal("print_queue_processing_started", {
          details: {
            order_id: currentOrder.order_id,
            source: currentItem.source,
          },
          diagnosticRunId: diagnosticContext?.diagnostic_run_id,
          diagnosticCommandId: diagnosticContext?.diagnostic_command_id,
          deviceId: diagnosticContext?.device_id,
          commandType: diagnosticContext?.command_type,
        }),
      );
      set({
        currentJobId: currentOrder.order_id,
        orderInQuestion: currentOrder,
        receiptReady: false,
        status: "printing",
      });

      await new Promise((r) => setTimeout(r, 500));

      try {
        const routing = get().printerRouting;
        const targetPrinterIds = new Set(
          currentItem.source === "manual"
            ? routing.manualPrintPrinterIds
            : routing.autoPrintPrinterIds,
        );
        const connectedPrinters = get().getConnectedPrinters();
        const targetPrinters = connectedPrinters.filter((printer) =>
          targetPrinterIds.has(getPrinterId(printer)),
        );
        if (targetPrinters.length === 0)
          throw new Error("No printer selected");

        const uri = await get().captureReceipt();
        await printImageToPrinters(
          uri,
          targetPrinters,
          get().getPrinterProfile,
          "receipt_queue",
          {
            orderId: currentOrder.order_id,
            diagnosticContext,
          },
        );

        set((state) => ({ printJobQueue: state.printJobQueue.slice(1) }));
      } catch (error) {
        if (String(error).includes("No printer selected")) {
          set((state) => ({
            printJobQueue: state.printJobQueue.slice(1),
          }));
          set({
            status: "error",
            error: "No printer selected. Continuing queue.",
          });
          continue;
        }
        set({
          status: "error",
          error: `Print failed for order ${currentOrder.order_id}: ${error}`,
        });
        break;
      }
    }
  } finally {
    set({
      isProcessing: false,
      currentJobId: null,
      orderInQuestion: null,
      status:
        get().printers.star.length > 0 || get().printers.epson.length > 0
          ? "discovered"
          : "initialized",
    });
  }
}

/*
adds an order to the print queue
*/
export function addToPrintQueueAction(
  store: StoreLike,
  order: Order,
  manual = false,
): void {
  const state = store.getState();
  const source: PrintJobSource = manual ? "manual" : "auto";
  const diagnosticContext = useLogStore
    .getState()
    .getDiagnosticOrderContext(order.order_id);

  if (!manual && state.printedOrderIds.has(order.order_id)) return;

  const isDuplicate = state.printJobQueue.some(
    (item) => item.order.order_id === order.order_id && item.source === source,
  );
  if (isDuplicate) return;

  void useLogStore.getState().trackHealthSignal(
    buildPosSignal("print_queue_called", {
      details: {
        order_id: order.order_id,
        source,
      },
      diagnosticRunId: diagnosticContext?.diagnostic_run_id,
      diagnosticCommandId: diagnosticContext?.diagnostic_command_id,
      deviceId: diagnosticContext?.device_id,
      commandType: diagnosticContext?.command_type,
    }),
  );

  store.setState((state) => {
    let nextPrinted = state.printedOrderIds;
    if (!manual) {
      nextPrinted = new Set([...state.printedOrderIds, order.order_id]);
      if (nextPrinted.size > PRINTED_ORDER_IDS_MAX) {
        const arr = [...nextPrinted].sort((a, b) => a - b);
        nextPrinted = new Set(arr.slice(-PRINTED_ORDER_IDS_MAX));
      }
    }
    return {
      printJobQueue: [...state.printJobQueue, { order, source }],
      printedOrderIds: nextPrinted,
    };
  });

  if (!store.getState().isProcessing) {
    void store.getState().processPrintQueue();
  }
}
