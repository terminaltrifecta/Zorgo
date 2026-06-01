import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { NativeTableCanvas } from "@zorgo/native/components";
import { CartStore } from "@zorgo/universal";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { type Table } from "@zorgo/universal/schemas";

interface TableSelectorModalProps {
	onComplete: () => void;
}

export default function TableSelectorModal({
	onComplete,
}: TableSelectorModalProps) {
	const close = useModalStore((state) => state.close);
	const [selectedTable, setSelectedTable] = useState<Table | null>(null);

	function handleConfirm() {
		if (!selectedTable) return;
		CartStore.getState().setTableNumber(selectedTable.table_number);
		onComplete();
		close();
	}

	return (
		<View className="flex-1">
			<Text className="text-2xl text-white font-semibold px-6 pt-4 pb-2">
				Select a Table
			</Text>
			<View className="flex-1">
				<NativeTableCanvas
					selectedTableNumber={selectedTable?.table_number}
					onSelect={setSelectedTable}
				/>
			</View>
			{selectedTable !== null && (
				<Pressable
					className="absolute bottom-6 right-6 bg-white rounded-2xl px-6 py-4"
					onPress={handleConfirm}
				>
					<Text className="text-xl font-extrabold text-black">Continue</Text>
				</Pressable>
			)}
		</View>
	);
}
