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
  const [layoutCompleted, setLayoutCompleted] = useState(false);


  // capture and set ref on re-render if all conditions are met
  useEffect(() => {
    if (!ref.current || !currentJobId || !layoutCompleted) {
      console.log("[PosHiddenPrintSurfaces] Layout not completed, cannot capture image");
      return;
    }
    console.log("PosHiddenPrintSurfaces: capturing image");

    captureRef(ref.current,
      {
        format: "png",
        quality: 0.9,
        result: "tmpfile"
      }).then(uri => {
        console.log("Image captured. Uri: ", uri);
        PrinterStore.getState().processor.notifyStepUpdate(currentJobId, "capture", "success", uri);

      }).catch(error => {
        console.error("Error capturing image: ", error);
        PrinterStore.getState().processor.notifyStepUpdate(currentJobId, "capture", "failure", null, error);

      }

      )
  }, [currentJobId, layoutCompleted]);

  // reset local layout state when job changes
  useEffect(() => {
    setLayoutCompleted(false);
  }, [currentJobId]);



  function onLayout() {
    if (!currentJobId) {
      console.log("no job id, cannot layout")
      return;
    };

    console.log("setting local layout state to true")
    setLayoutCompleted(true);
  }

  return (
    <>
      <ViewShot
        style={{ position: "absolute", left: 800 }}
        ref={ref}
        onLayout={onLayout}
        options={{
          fileName: "Your-File-Name",
          format: "jpg",
          quality: 0.9
        }}>
        {currentJob?.data.type === "order" ? (

          <Receipt
            order={currentJob.data.body as Order}
            config={currentJob.receiptStyle as ReceiptStyle} />

        ) :
          currentJob?.data.type === "drawer" ? (
            <DrawerReport />
          ) :
            (<View>
              <Text>
                No job selected
              </Text>
            </View>)}
      </ViewShot >

    </>
  );
}
