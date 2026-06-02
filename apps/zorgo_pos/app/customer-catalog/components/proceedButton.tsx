import { View, Text, ActivityIndicator } from "react-native";
import { twMerge } from "tailwind-merge";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

interface ProceedButtonProps {
	isProceeding: boolean;
	onPress: () => void;
}

export default function ProceedButton({ isProceeding, onPress }: ProceedButtonProps) {
	return (
		<View className="flex-row justify-end mt-4 pt-2">
			<AnimatedButton
				className={twMerge(
					"bg-primary border-2 border-faintWhite rounded-xl py-3.5 px-8 items-center justify-center min-w-[140px]",
					isProceeding && "opacity-50",
				)}
				onPress={isProceeding ? undefined : onPress}>
				{isProceeding ? (
					<ActivityIndicator color="white" />
				) : (
					<Text className="text-white text-xl font-semibold">Proceed</Text>
				)}
			</AnimatedButton>
		</View>
	);
}
