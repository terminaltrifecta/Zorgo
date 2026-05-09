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
import { Order } from "@zorgo/universal/interfaces";

// captures receipt
export function PosHiddenPrintSurfaces() {
  const ref = useRef<ViewShot>(null);
  const currentJob = PrinterStore((state) => state.currentJob);

  // path to temp file of latest image
  const [capturedUri, setCapturedUri] = useState<string | null>(null);

  // what to do on re-render
  useEffect(() => {
    if (!ref.current) {
      return;
    }
    // what to do after image capture is done
    captureRef(ref.current).then(uri => {
      console.log("Image captured. Uri: ", uri);
      setCapturedUri(uri);
    });
  }, [currentJob]);




  return (
    <>
      <ViewShot
        style={{ position: "absolute", left: 800 }}
        ref={ref}
        options={{
          fileName: "Your-File-Name",
          format: "jpg",
          quality: 0.9
        }}>
        {currentJob?.data.type === "order" ? (

          <Receipt
            order={currentJob.data.body}
            config={currentJob.receiptStyle as ReceiptConfig} />

        ) :
          currentJob?.data.type === "drawer" ? (
            <DrawerReport
              drawer={currentJob.data.body as DrawerReportData}
              config={currentJob.receiptStyle as ReceiptConfig} />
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
