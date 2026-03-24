import React from "react";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { ReceiptStore } from "@zorgo/universal/store";
import { ModalBase, Receipt } from "@zorgo/native/components";
import { addToPrintQueue } from "@zorgo/native/store/PrinterStore";
import { testOrder } from "@zorgo/universal";
import { ScrollView, View } from "react-native";

export default function ReceiptPreviewModal() {
    const { goBack, close, stack, getWorkingData, setWorkingData } =
        useModalStore();
    const receiptConfig = ReceiptStore((state) => state.activeReceipt.config);

    return (
        <ModalBase
            title="Receipt Preview"
            description="Check out how your receipt will look"
            saveLabel="Print Receipt"
            onSave={() => {
                // print the receipt
                addToPrintQueue(testOrder as any);
            }}
        >
            <ScrollView
                className="flex-1"
                contentContainerClassName="justify-center flex gap-8"
            >
                <View className="w-fit p-2 1-2 border-gray-600 rounded-xl">
                    <Receipt
                        order={testOrder as any}
                        config={receiptConfig as any}
                    />
                </View>
            </ScrollView>
        </ModalBase>
    );
}
