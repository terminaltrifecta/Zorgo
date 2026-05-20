import { View } from "react-native";
import Receipt from "@zorgo/native/components/Receipt";
import DrawerReport from "@zorgo/native/components/DrawerReport";
import { Text } from "react-native";
import { useLayoutEffect, useRef, useState } from "react";
import ViewShot from "react-native-view-shot";
import { captureRef } from "react-native-view-shot";
import { PrinterStore } from "@zorgo/native/store";
import { PrintJob, ReceiptStyle } from "@zorgo/universal/interfaces";

// captures receipt


export function PosHiddenPrintSurfaces() {
  const ref = useRef<ViewShot | null>(null);
  const capturedJobIdRef = useRef<string | null>(null);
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
  }, [currentJobId]);

  function onInnerLayout(height: number) {
    measuredGenerationRef.current = sessionGenerationRef.current;
    setContentHeight(height);
  }

  function onViewShotLayout() {
    if (contentHeight === null || contentHeight <= 0) return;
    if (measuredGenerationRef.current !== sessionGenerationRef.current) return;
    if (!ref.current || !currentJobId || !isCapturing) return;
    if (capturedJobIdRef.current === currentJobId) return;

    capturedJobIdRef.current = currentJobId;

    const jobSnapshot = currentJob!;
    captureRef(ref, { format: "png", quality: 0.9, result: "tmpfile" })
      .then((uri) =>
        PrinterStore.getState().processor.notifyStepUpdate(jobSnapshot.id, "capture", "success", uri)
      )
      .catch((error) => {
        capturedJobIdRef.current = null;
        PrinterStore.getState().processor.notifyStepUpdate(jobSnapshot.id, "capture", "failure", null, error);
      });
  }

  const captureHeight = contentHeight != null ? contentHeight * verticalScale : undefined;

  return (
    <ViewShot
      key={currentJobId ?? "no-job"}
      ref={ref}
      onLayout={onViewShotLayout}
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
