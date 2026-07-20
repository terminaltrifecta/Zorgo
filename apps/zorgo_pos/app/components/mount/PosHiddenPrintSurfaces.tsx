  import { View, InteractionManager } from "react-native";
import Receipt from "@zorgo/native/components/Receipt";
import DrawerReport from "@zorgo/native/components/DrawerReport";
import MonthlyReport from "@zorgo/native/components/MonthlyReport";
import { Text } from "react-native";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ViewShot from "react-native-view-shot";
import { captureRef } from "react-native-view-shot";
import { PrinterStore } from "@zorgo/native/store";
import { PrintJob } from "@zorgo/universal/interfaces";

const LAYOUT_SETTLE_MS = 48;
// Comfortably inside CAPTURE_TIMEOUT_MS (15s, queue.ts) so this fires first and
// reports the specific cause instead of the queue's generic "timed out".
const INTERACTION_STALL_MS = 10_000;


export function PosHiddenPrintSurfaces() {
  const ref = useRef<ViewShot | null>(null);
  const capturedJobIdRef = useRef<string | null>(null);
  const captureInFlightRef = useRef(false);
  const sessionGenerationRef = useRef(0);
  const measuredGenerationRef = useRef(-1);

  const currentJobId = PrinterStore((s) => s.currentJobId);
  const currentJob = PrinterStore((s) => s.jobs.get(s.currentJobId ?? ""));
  const verticalScale = PrinterStore((s) => {
    const printerId = s.jobs.get(s.currentJobId ?? "")?.targetPrinterId;
    return printerId ? (s.printers.get(printerId)?.info.verticalScale.value ?? 1) : 1;
  });

  const isCapturing =
    currentJob?.status === "capturing" &&
    (currentJob.data.requestType === "PrintOrderRequest" ||
      currentJob.data.requestType === "PrintDrawerReportRequest" ||
      currentJob.data.requestType === "PrintMonthlyReportRequest");

  const [contentHeight, setContentHeight] = useState<number | null>(null);

  // Reset before paint so we never accept a layout measurement from the previous session.
  useLayoutEffect(() => {
    sessionGenerationRef.current += 1;
    measuredGenerationRef.current = -1;
    setContentHeight(null);
    capturedJobIdRef.current = null;
    captureInFlightRef.current = false;
  }, [currentJobId]);

  function onInnerLayout(height: number) {
    measuredGenerationRef.current = sessionGenerationRef.current;
    setContentHeight((prev) => {
      if (prev !== height) {
        capturedJobIdRef.current = null;
        captureInFlightRef.current = false;
      }
      return height;
    });
  }

  useEffect(() => {
    if (!isCapturing || !currentJobId || !currentJob) return;
    if (contentHeight === null || contentHeight <= 0) return;
    if (measuredGenerationRef.current !== sessionGenerationRef.current) return;

    const generation = sessionGenerationRef.current;
    const jobId = currentJobId;
    const jobSnapshot = currentJob;
    const effectStart = Date.now();

    let cancelled = false;
    let interactionTask: { cancel: () => void } | null = null;
    let watchdogTimer: ReturnType<typeof setTimeout> | null = null;

    const settleTimer = setTimeout(() => {
      const settleMs = Date.now() - effectStart;
      const interactionWaitStart = Date.now();

      watchdogTimer = setTimeout(() => {
        if (cancelled || generation !== sessionGenerationRef.current) return;
        PrinterStore.getState().processor.notifyStepUpdate(
          jobSnapshot.id,
          "capture",
          "failure",
          null,
          new Error(`Receipt capture stalled: still waiting on InteractionManager after ${INTERACTION_STALL_MS}ms`),
          { settle_ms: settleMs, interaction_wait_ms: Date.now() - interactionWaitStart },
        );
      }, INTERACTION_STALL_MS);

      interactionTask = InteractionManager.runAfterInteractions(() => {
        if (watchdogTimer) clearTimeout(watchdogTimer);
        const interactionWaitMs = Date.now() - interactionWaitStart;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (cancelled) return;
            if (generation !== sessionGenerationRef.current) return;
            if (!ref.current) return;
            if (capturedJobIdRef.current === jobId || captureInFlightRef.current) return;

            capturedJobIdRef.current = jobId;
            captureInFlightRef.current = true;
            const captureStart = Date.now();

            captureRef(ref, { format: "png", quality: 0.9, result: "tmpfile" })
              .then((uri) => {
                if (cancelled || generation !== sessionGenerationRef.current) return;
                PrinterStore.getState().processor.notifyStepUpdate(
                  jobSnapshot.id,
                  "capture",
                  "success",
                  uri,
                  undefined,
                  { settle_ms: settleMs, interaction_wait_ms: interactionWaitMs, capture_ms: Date.now() - captureStart },
                );
              })
              .catch((error) => {
                capturedJobIdRef.current = null;
                if (cancelled || generation !== sessionGenerationRef.current) return;
                PrinterStore.getState().processor.notifyStepUpdate(
                  jobSnapshot.id,
                  "capture",
                  "failure",
                  null,
                  error,
                  { settle_ms: settleMs, interaction_wait_ms: interactionWaitMs, capture_ms: Date.now() - captureStart },
                );
              })
              .finally(() => {
                captureInFlightRef.current = false;
              });
          });
        });
      });
    }, LAYOUT_SETTLE_MS);

    return () => {
      cancelled = true;
      clearTimeout(settleTimer);
      if (watchdogTimer) clearTimeout(watchdogTimer);
      interactionTask?.cancel();
    };
  }, [contentHeight, isCapturing, currentJobId, currentJob, verticalScale]);

  const captureHeight = contentHeight != null ? contentHeight * verticalScale : undefined;

  return (
    <ViewShot
      key={currentJobId ?? "no-job"}
      ref={ref}
      style={{
        position: "absolute",
        left: 2000,
        bottom: 2000,
        height: captureHeight,
      }}
    >
      <View
        style={{
          transform: [{ scaleY: verticalScale }],
          transformOrigin: "top",
        }}
        onLayout={(e) => onInnerLayout(e.nativeEvent.layout.height)}
      >
        <PrintSurface job={currentJob} jobId={currentJobId} layoutWidth={350} />
      </View>
    </ViewShot>
  );
}

function PrintSurface({
  job,
  jobId,
  layoutWidth,
}: {
  job: PrintJob | undefined;
  jobId: string | null;
  layoutWidth: number;
}) {
  if (!job) return <Text>No job selected</Text>;
  if (job.data.requestType === "PrintOrderRequest") {
    return job.receiptStyle
      ? (
        <Receipt
          key={jobId}
          order={job.data.order}
          config={job.receiptStyle}
          layoutWidth={layoutWidth}
        />
      )
      : <Text>Missing receipt style</Text>;
  }
  if (job.data.requestType === "PrintDrawerReportRequest") {
    return <DrawerReport key={jobId} data={job.data.drawerReport} layoutWidth={layoutWidth} />;
  }
  if (job.data.requestType === "PrintMonthlyReportRequest") {
    return <MonthlyReport key={jobId} data={job.data.report} layoutWidth={layoutWidth} />;
  }
  return null;
}
