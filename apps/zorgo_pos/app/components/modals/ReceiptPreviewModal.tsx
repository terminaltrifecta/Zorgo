import React from "react";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { Order, ReceiptTemplate } from "@zorgo/universal/interfaces";
import { ModalBase, Receipt } from "@zorgo/native/components";
import usePrintStore, {
	addToPrintQueue,
} from "@zorgo/native/store/PrinterStore";
import { testOrder } from "@zorgo/universal";
import { ScrollView, View } from "react-native";

interface RuleSelectionModalProps {
	receiptTemplate: ReceiptTemplate;
}

export default function ReceiptPreviewModal({
	receiptTemplate,
}: RuleSelectionModalProps) {
	const { goBack, close, stack, getWorkingData, setWorkingData } =
		useModalStore();

	return (
		<ModalBase
			title="Receipt Preview"
			description="Check out how your receipt will look"
			saveLabel="Print Receipt"
			onSave={() => {
				// print the receipt
				addToPrintQueue(testOrder as any);
			}}>
			<ScrollView className="flex-1"
				contentContainerClassName="justify-center flex gap-8">
				<View className="w-fit p-2 border-2 border-gray-600 rounded-xl">
					<Receipt receiptTemplate={receiptTemplate} order={testOrder as any} />
				</View>
			</ScrollView>
		</ModalBase>
	);
}