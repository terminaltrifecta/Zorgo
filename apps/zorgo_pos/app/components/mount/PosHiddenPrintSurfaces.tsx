import { View } from "react-native";
import Receipt from "@zorgo/native/components/Receipt";
import DrawerReport from "@zorgo/native/components/DrawerReport";
import { useGetOrderInQuestion } from "@zorgo/native/store/PrinterStore";
import { ReceiptStore } from "@zorgo/universal/store";

export function PosHiddenPrintSurfaces({
  orderInQuestion,
  receiptConfig,
}: {
  orderInQuestion: ReturnType<typeof useGetOrderInQuestion>;
  receiptConfig: ReturnType<typeof ReceiptStore.getState>["activeReceipt"]["config"];
}) {
  return (
    <>
      <View style={{ position: "absolute", left: -3000 }}>
        <Receipt
          order={(orderInQuestion as any) ?? null}
          config={receiptConfig as any}
        />
      </View>
      <View style={{ position: "absolute", left: -3000 }}>
        <DrawerReport />
      </View>
    </>
  );
}
