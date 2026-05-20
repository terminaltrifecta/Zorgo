import { View } from "react-native";
import Receipt from "@zorgo/native/components/Receipt";
import DrawerReport from "@zorgo/native/components/DrawerReport";
import { Text } from "react-native";
import { useRef, useState } from "react";
import ViewShot from "react-native-view-shot";
import { captureRef } from "react-native-view-shot";
import { useEffect } from "react";
import { PrinterStore } from "@zorgo/native/store";
import { PrintJob, ReceiptStyle } from "@zorgo/universal/interfaces";

// captures receipt


export function PosHiddenPrintSurfaces() {
  const ref = useRef<ViewShot | null>(null); // ref to viewshot
  const capturedJobIdRef = useRef<string | null>(null); // for preventing duplicate captures

  const currentJobId = PrinterStore((s) => s.currentJobId);
  const currentJob = PrinterStore((s) => s.jobs.get(s.currentJobId ?? ""));
  const verticalScale = PrinterStore((s) => {
    const printerId = s.jobs.get(s.currentJobId ?? "")?.targetPrinterId;
    return printerId ? (s.printers.get(printerId)?.info.verticalScale.value ?? 1) : 1;
  });
  const captureWidth = PrinterStore((s) => {
    const printerId = s.jobs.get(s.currentJobId ?? "")?.targetPrinterId;
    const width = printerId ? s.printers.get(printerId)?.info.dpi.value : undefined;
    return typeof width === "number" && width > 0 ? width : 400;
  });

  const isCapturing =
    currentJob?.status === "capturing" &&
    (currentJob.data.requestType === "PrintOrderRequest" ||
      currentJob.data.requestType === "PrintDrawerReportRequest");

  const [contentHeight, setContentHeight] = useState<number | null>(null);

  useEffect(() => {
    setContentHeight(null);
  }, [currentJobId, captureWidth]);

  // fires after ViewShot lays out — by then contentHeight may or may not be set.
  // when contentHeight changes the ViewShot height changes, triggering this again.
  function onViewShotLayout() {
    if (contentHeight === null) return; // wait until content height is measured
    if (!ref.current || !currentJobId || !isCapturing) return;
    if (capturedJobIdRef.current === currentJobId) return;
    capturedJobIdRef.current = currentJobId;

    const jobSnapshot = currentJob!;
    captureRef(ref, { format: "png", quality: 0.9, result: "tmpfile" })
      .then((uri) =>
        PrinterStore.getState().processor.notifyStepUpdate(jobSnapshot.id, "capture", "success", uri)
      )
      .catch((error) => {
        capturedJobIdRef.current = null; // allow retry
        PrinterStore.getState().processor.notifyStepUpdate(jobSnapshot.id, "capture", "failure", null, error);
      });
  }

  // The scaled height the ViewShot needs to capture in order to include all transformed content.
  const captureHeight = contentHeight != null ? contentHeight * verticalScale : undefined;

  return (
    <ViewShot
      key={currentJobId ?? "no-job"}
      ref={ref}
      onLayout={onViewShotLayout}
      style={{ position: "absolute", left: 2000, bottom: 2000, height: captureHeight }}
    >
      <View
        style={{ transform: [{ scaleY: verticalScale }], transformOrigin: "top", width: captureWidth }}
        onLayout={(e) => setContentHeight(e.nativeEvent.layout.height)}
      >
        <PrintSurface job={currentJob} jobId={currentJobId} />
      </View>
    </ViewShot>
  );
}

function PrintSurface({ job, jobId }: { job: PrintJob | undefined; jobId: string | null }) {
  if (!job) return <Text>No job selected</Text>;
  if (job.data.requestType === "PrintOrderRequest") {
    return job.receiptStyle
      ? <Receipt key={jobId} order={job.data.order} config={job.receiptStyle} />
      : <Text>Missing receipt style</Text>;
  }
  if (job.data.requestType === "PrintDrawerReportRequest") {
    return <DrawerReport key={jobId} />;
  }
  return null;
}