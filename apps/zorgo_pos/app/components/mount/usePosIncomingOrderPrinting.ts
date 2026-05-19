import { useEffect, useRef } from "react";
import { Audio } from "expo-av";
import { buildPosSignal } from "@zorgo/native/utils/posHealthChecks";
import { LogStore } from "@zorgo/universal/store";
import type { Order } from "@zorgo/universal/interfaces";
import PrinterStore, { requestPrintJob } from "@zorgo/native/store/PrinterStore";

export function usePosIncomingOrderPrinting({
  orders,
  timeInitialized,
}: {
  orders: Order[];
  timeInitialized: () => unknown;
}) {
  const soundRef = useRef<Audio.Sound | null>(null);
  const seenIncomingOrderIdsRef = useRef<Set<number>>(new Set());

  // Reactive subscription — re-renders (and re-runs the effect) when a printer connects or disconnects
  const hasPrinters = PrinterStore((state) =>
    Array.from(state.printers.values()).some((p) => p.info.isConnnected.value === true)
  );

  useEffect(() => {
    const sound = soundRef.current;
    return () => {
      void sound?.unloadAsync();
    };
  }, []);

  useEffect(() => {
    if (!hasPrinters) return;
    if (!orders || orders.length === 0) return;

    const initializedAt = timeInitialized();
    if (!initializedAt) return;
    const appStartMs = new Date(initializedAt as any).getTime();
    if (isNaN(appStartMs)) return;

    const newOrders = orders.filter(
      (order) =>
        (order.order_status === 1 || order.order_status === 6) &&
        new Date(order.time_placed as any).getTime() > appStartMs,
    );

    if (newOrders.length === 0) return;

    if (soundRef.current) {
      soundRef.current.replayAsync();
    }

    newOrders.forEach((order) => {
      if (!seenIncomingOrderIdsRef.current.has(order.order_id)) {
        seenIncomingOrderIdsRef.current.add(order.order_id);

        const diagnosticContext = LogStore.getState().getDiagnosticOrderContext(
          order.order_id,
        );
        void LogStore.getState().trackHealthSignal(
          buildPosSignal("order_received", {
            details: {
              order_id: order.order_id,
              order_status: order.order_status,
            },
            diagnosticRunId: diagnosticContext?.diagnostic_run_id,
            diagnosticCommandId: diagnosticContext?.diagnostic_command_id,
            deviceId: diagnosticContext?.device_id,
            commandType: diagnosticContext?.command_type,
          }),
        );

        requestPrintJob({
          payload: {
            data: {
              type: "order",
              body: order,
            },
          },
          source: "auto",
          requestedStyle: "kitchen",
        });
      }
    });
  }, [orders, timeInitialized, hasPrinters]);
}
