import { View, Text } from "react-native";
import { twMerge } from "tailwind-merge";
import { TableCanvas } from "@zorgo/native/components";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { CartStore } from "@zorgo/universal";
import { useModalStore } from "@zorgo/universal/store/ModalStore";

interface TableSelectorModalProps {
	onComplete: () => void;
}

export default function TableSelectorModal({
	onComplete,
}: TableSelectorModalProps) {
	const close = useModalStore((state) => state.close);
	const selectedTableNumber = CartStore(
		(state) => state.workingOrder.table_number,
	);
	const hasSelection = selectedTableNumber != null;

	function handleTableSelect(tableNumber: number) {
		if (tableNumber === selectedTableNumber) {
			CartStore.getState().setTableNumber(undefined);
			return;
		}
		CartStore.getState().setTableNumber(tableNumber);
	}

	function handleClear() {
		CartStore.getState().setTableNumber(undefined);
	}

	function handleConfirm() {
		if (!hasSelection) return;
		onComplete();
		close();
	}

	return (
		<View className="flex-1">
			<Text className="text-2xl text-white font-semibold px-6 pt-4 pb-2">
				Select a Table
			</Text>
			<View className="flex-1">
				<TableCanvas
					selectedTableNumber={selectedTableNumber}
					onSelect={handleTableSelect}
				/>
			</View>
			<View className="absolute bottom-6 right-6 flex-row items-center gap-3">
				<AnimatedButton
					className={twMerge(
						"rounded-2xl border-2 border-faintWhite px-6 py-4",
						!hasSelection && "opacity-20",
					)}
					onPress={hasSelection ? handleClear : undefined}>
					<Text className="text-xl font-semibold text-white">Clear</Text>
				</AnimatedButton>
				<AnimatedButton
					className={twMerge(
						"rounded-2xl border-2 border-faintWhite px-6 py-4",
						hasSelection ? "bg-primary" : "opacity-20",
					)}
					onPress={hasSelection ? handleConfirm : undefined}>
					<Text className="text-xl font-extrabold text-primaryText">
						Continue
					</Text>
				</AnimatedButton>
			</View>
		</View>
	);
}
