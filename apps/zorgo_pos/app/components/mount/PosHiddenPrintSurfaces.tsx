import { View, InteractionManager } from "react-native";
import Receipt from "@zorgo/native/components/Receipt";
import DrawerReport from "@zorgo/native/components/DrawerReport";
import { Text } from "react-native";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ViewShot from "react-native-view-shot";
import { captureRef } from "react-native-view-shot";
import { PrinterStore } from "@zorgo/native/store";
import { PrintJob } from "@zorgo/universal/interfaces";

/** Wait for receipt layout to stop changing before capturing (ms). */
const LAYOUT_SETTLE_MS = 48;

// captures receipt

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
      currentJob.data.requestType === "PrintDrawerReportRequest");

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
        // Content grew/shrank (e.g. discount row) — allow a fresh capture for this job.
        capturedJobIdRef.current = null;
        captureInFlightRef.current = false;
      }
      return height;
    });
  }

  // Capture after height is known, ViewShot has been sized, and layout has settled.
  useEffect(() => {
    if (!isCapturing || !currentJobId || !currentJob) return;
    if (contentHeight === null || contentHeight <= 0) return;
    if (measuredGenerationRef.current !== sessionGenerationRef.current) return;

    const generation = sessionGenerationRef.current;
    const jobId = currentJobId;
    const jobSnapshot = currentJob;

    let cancelled = false;
    let interactionTask: { cancel: () => void } | null = null;

    const settleTimer = setTimeout(() => {
      interactionTask = InteractionManager.runAfterInteractions(() => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (cancelled) return;
            if (generation !== sessionGenerationRef.current) return;
            if (!ref.current) return;
            if (capturedJobIdRef.current === jobId || captureInFlightRef.current) return;

            capturedJobIdRef.current = jobId;
            captureInFlightRef.current = true;

            captureRef(ref, { format: "png", quality: 0.9, result: "tmpfile" })
              .then((uri) => {
                if (cancelled || generation !== sessionGenerationRef.current) return;
                PrinterStore.getState().processor.notifyStepUpdate(
                  jobSnapshot.id,
                  "capture",
                  "success",
                  uri,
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
    return <DrawerReport key={jobId} />;
  }
  return null;
}
