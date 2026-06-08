import { createElement } from "react";
import {
	View,
	Text,
	ActivityIndicator,
	KeyboardAvoidingView,
	ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { twMerge } from "tailwind-merge";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { SkipNext } from "iconoir-react-native";

interface CatalogFooterProps {
	isValid: boolean;
	isProceeding: boolean;
	onSkip: () => void;
	onProceed: () => void;
	mode: "mid-order" | "checkout";
}

export default function CatalogFooter({
	isValid,
	isProceeding,
	onSkip,
	onProceed,
	mode,
}: CatalogFooterProps) {
	const { bottom } = useSafeAreaInsets();

	return createElement(
		KeyboardAvoidingView,
		{
			behavior: "position",
			keyboardVerticalOffset: bottom,
			style: {
				justifyContent: "flex-end",
				display: "flex",
				flexDirection: "row",
			},
		},
		<View className="w-[33vw] flex-row justify-end gap-3 bg-primaryBg p-4">
			<AnimatedButton
				className="rounded-xl p-4 border-2 border-faintWhite flex-row items-center justify-center gap-3 active:opacity-70 bg-white border-white"
				disabled={isProceeding}
				onPress={onSkip}>
				<View className="shrink-0">
					<SkipNext color="#32323C" width={24} height={24} />
				</View>
				<Text className="text-xl font-semibold shrink min-w-0 text-darkerBg">
					Use Anonymous
				</Text>
			</AnimatedButton>
			<AnimatedButton
				className={twMerge(
					"bg-primary border-2 border-faintWhite rounded-xl py-4 px-8 flex flex-row gap-2 items-center",
					isValid ? "bg-primary border-2 border-faintWhite" : "bg-lighterBg border-2 border-faintWhite",
				)}
				disabled={isProceeding || !isValid}
				onPress={onProceed}>
				{isProceeding ? (
					<ActivityIndicator color="white" />
				) : (
					<Text className="text-white text-xl font-semibold">
						{mode === "mid-order" ? "Set Customer" : "Proceed"}
					</Text>
				)}
			</AnimatedButton>
		</View>,
	);
}
