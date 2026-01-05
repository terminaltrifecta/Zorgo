import { View, Text, TouchableOpacity } from "react-native";
import { useModalStore } from "../../../universal/store/ModalStore";
import { Bin, Undo } from "iconoir-react-native";
import { twMerge } from "tailwind-merge";

interface ModalBaseProps {
	title: string;
	description: string;
	saveLabel: string;
	onSave: () => void;
	saveDisabled?: boolean;
	onDelete?: () => void;
	children: React.ReactNode;
}

export default function ModalBase({
	title,
	description,
	saveLabel,
	onSave,
	saveDisabled,
	onDelete,
	children,
}: ModalBaseProps) {
	const stack = useModalStore((state) => state.stack);
	const goBack = useModalStore((state) => state.goBack);

	return (
		<View className="flex-1">
			{/* Header */}
			<View className="flex-row justify-between">
				<View className="flex-col gap-4 pb-4 shrink-0 flex-1">
					<Text className="text-lg text-black">{description}</Text>
				</View>

				{onDelete && (
					<TouchableOpacity
						className="p-4 bg-red-500 rounded-xl items-center justify-center aspect-square h-14 w-14"
						onPress={onDelete}
					>
						<Bin color="white" height={24} width={24} />
					</TouchableOpacity>
				)}
			</View>

			{/* Body */}
			<View className="flex-1 min-h-0 flex-col">{children}</View>

			{/* Footer */}
			<View className="flex-row gap-4 w-full py-4 shrink-0 bg-white">
				{stack.length > 1 && (
					<TouchableOpacity
						onPress={goBack}
						className="flex-row gap-2 justify-center items-center w-1/3 max-w-32 p-4 rounded-xl bg-gray-200"
					>
						<Text className="text-gray-700 text-center text-base font-medium">Return</Text>
						<Undo color="#374151" height={20} width={20} />
					</TouchableOpacity>
				)}
				<TouchableOpacity
					className={twMerge(
						"p-4 rounded-xl flex-1 bg-zirple-200 justify-center items-center",
						saveDisabled && "opacity-50"
					)}
					onPress={onSave}
					disabled={saveDisabled}
				>
					<Text className="text-white text-center text-lg font-bold">{saveLabel}</Text>
				</TouchableOpacity>
			</View>
		</View>
	);
}
