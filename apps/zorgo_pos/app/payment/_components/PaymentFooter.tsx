import { View, Text, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
	const { bottom } = useSafeAreaInsets();

	return (
		<View className="flex-row justify-end p-4" style={{ paddingBottom: 16 + bottom }}>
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
