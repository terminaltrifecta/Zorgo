import { View, Text, ActivityIndicator } from "react-native";
import { twMerge } from "tailwind-merge";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

export default function PaymentFooter({
	label = "Proceed",
	disabled = false,
	loading = false,
	onPress,
}: {
	label?: string;
	disabled?: boolean;
	loading?: boolean;
	onPress: () => void;
}) {
	return (
		<View className="flex-row justify-end p-4">
			<AnimatedButton
				className={twMerge(
					"border-2 border-faintWhite rounded-xl py-4 px-8 flex-row gap-2 items-center",
					disabled ? "bg-lighterBg" : "bg-primary",
				)}
				disabled={disabled || loading}
				onPress={onPress}
			>
				{loading ? (
					<ActivityIndicator color="white" />
				) : (
					<Text className="text-white text-xl font-semibold">{label}</Text>
				)}
			</AnimatedButton>
		</View>
	);
}
