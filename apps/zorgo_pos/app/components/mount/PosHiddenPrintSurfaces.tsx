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

// captures receipt
export function PosHiddenPrintSurfaces() {
  const ref = useRef<ViewShot>(null);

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
  }, []);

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
        <View className="bg-red-500 w-[300px] h-[300px]">
          <Text>Random Text Blah</Text>
        </View>
      </ViewShot>

    </>
  );
}