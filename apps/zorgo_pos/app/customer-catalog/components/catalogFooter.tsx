import { View, Text, ActivityIndicator } from "react-native";
import { twMerge } from "tailwind-merge";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

interface CatalogFooterProps {
	isProceeding: boolean;
	onSkip: () => void;
	onProceed: () => void;
	mode: "mid-order" | "checkout";
}

export default function CatalogFooter({
	isProceeding,
	onSkip,
	onProceed,
	mode
}: CatalogFooterProps) {
	return (
		<View
			className="absolute bottom-6 right-6 flex-row items-center gap-3 z-10"
			pointerEvents="box-none">
			<AnimatedButton
				className={twMerge(
					"border-2 border-faintWhite rounded-xl py-3.5 px-6 items-center justify-center min-w-[100px]",
					isProceeding && "opacity-50",
				)}
				onPress={isProceeding ? undefined : onSkip}>
				<Text className="text-white text-xl font-semibold">Skip</Text>
			</AnimatedButton>
			<AnimatedButton
				className={twMerge(
					"bg-primary border-2 border-faintWhite rounded-xl py-3.5 px-8 items-center justify-center min-w-[140px]",
					isProceeding && "opacity-50",
				)}
				onPress={isProceeding ? undefined : onProceed}>
				{isProceeding ? (
					<ActivityIndicator color="white" />
				) : (
					<Text className="text-white text-xl font-semibold">{mode === "mid-order" ? "Set Customer" : "Proceed"}</Text>
				)}
			</AnimatedButton>
		</View>
	);
}
