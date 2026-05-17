import { View, Image } from "react-native";
import Receipt from "@zorgo/native/components/Receipt";
import DrawerReport from "@zorgo/native/components/DrawerReport";
import { ReceiptStore } from "@zorgo/universal/store";
import { Text } from "react-native";
import { useRef, useState } from "react";
import ViewShot from "react-native-view-shot";
import { captureRef } from "react-native-view-shot";
import { useCallback } from "react";
import { useEffect } from "react";
import { PrinterStore } from "@zorgo/native/store";
import { DrawerReportData, Order, ReceiptStyle } from "@zorgo/universal/interfaces";

// captures receipt
export function PosHiddenPrintSurfaces() {
  const ref = useRef<ViewShot>(null);
  const currentJobId = PrinterStore((state) => state.currentJobId);
  const currentJob = PrinterStore((state) => state.jobs.get(currentJobId ?? ""));
  const targetPrinter = PrinterStore((state) =>
    currentJob?.targetPrinterId ? state.printers.get(currentJob.targetPrinterId) : undefined
  );
  const verticalScale = targetPrinter?.info.verticalScale.value ?? 1;

  const [laidOutJobId, setLaidOutJobId] = useState<string | null>(null);
  const capturedJobIdRef = useRef<string | null>(null);
  const [contentNaturalHeight, setContentNaturalHeight] = useState(0);

  // Reset measured height when a new job comes in so we re-measure before capturing.
  useEffect(() => {
    setContentNaturalHeight(0);
  }, [currentJobId]);

  console.log("[hidden-print] render", {
    currentJobId,
    targetPrinterId: currentJob?.targetPrinterId,
    status: currentJob?.status,
    laidOutJobId,
    capturedJobId: capturedJobIdRef.current,
    type: currentJob?.data.type,
  });

  useEffect(() => {
    if (!ref.current || !currentJobId) {
      console.log("[hidden-print] capture skipped: missing ref or current job", {
        hasRef: Boolean(ref.current),
        currentJobId,
        laidOutJobId,
      });
      return;
    }
    if (laidOutJobId !== currentJobId) {
      console.log("[hidden-print] capture skipped: layout belongs to different job", {
        currentJobId,
        laidOutJobId,
      });
      return;
    }
    if (capturedJobIdRef.current === currentJobId) {
      console.log("[hidden-print] capture skipped: job already captured", {
        currentJobId,
      });
      return;
    }

    capturedJobIdRef.current = currentJobId;
    console.log("[hidden-print] capture start", {
      currentJobId,
      targetPrinterId: currentJob?.targetPrinterId,
      status: currentJob?.status,
    });

    captureRef(ref.current, {
      format: "png",
      quality: 0.9,
      result: "tmpfile",
    })
      .then((uri) => {
        console.log("[hidden-print] capture success", {
          currentJobId,
          targetPrinterId: currentJob?.targetPrinterId,
          uri,
        });
        PrinterStore.getState().processor.notifyStepUpdate(
          currentJobId,
          "capture",
          "success",
          uri,
        );
      })
      .catch((error) => {
        capturedJobIdRef.current = null;
        console.error("[hidden-print] capture failure", {
          currentJobId,
          targetPrinterId: currentJob?.targetPrinterId,
          error,
        });
        PrinterStore.getState().processor.notifyStepUpdate(
          currentJobId,
          "capture",
          "failure",
          null,
          error,
        );
      });
  }, [currentJobId, laidOutJobId]);

  function onLayout() {
    if (!currentJobId) return;
    console.log("[hidden-print] layout", {
      currentJobId,
      targetPrinterId: currentJob?.targetPrinterId,
      status: currentJob?.status,
      contentNaturalHeight,
    });
    setLaidOutJobId(currentJobId);
  }

  return (
    <>
      <ViewShot
        key={currentJobId ?? "no-job"}
        ref={ref}
        onLayout={onLayout}
        style={{
          position: "absolute",
          left: 2000,
          bottom: 2000,
          // Once the natural height is known, fix the ViewShot height to the
          // scaled value so captureRef captures the full stretched image.
        }}
      >
        <View

          style={{
            transform: [{ scaleY: verticalScale }],
            transformOrigin: "top",
          }}
        >
          {currentJob?.data.type === "order" ? (
            <Receipt
              key={currentJobId}
              order={currentJob.data.body as Order}
              config={currentJob.receiptStyle as ReceiptStyle}
            />
          ) : currentJob?.data.type === "drawer" ? (
            <DrawerReport key={currentJobId} />
          ) : (
            <View>
              <Text>No job selected</Text>
            </View>
          )}
        </View>
      </ViewShot>

    </>
  );
}
