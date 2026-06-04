import { createElement } from "react";
import {
	View,
	Text,
	ActivityIndicator,
	KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { twMerge } from "tailwind-merge";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { User } from "iconoir-react-native";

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
				className={twMerge(
					"bg-primaryBg border-2 border-faintWhite rounded-xl py-4 px-6 flex flex-row gap-2 items-center",
					isProceeding && "opacity-50",
				)}
				onPress={isProceeding ? undefined : onSkip}>
				<User width={24} height={24} color="white" strokeWidth={2}/>
				<Text className="text-white text-xl font-semibold">Anonymous</Text>
			</AnimatedButton>
			<AnimatedButton
				className={twMerge(
					"bg-primary border-2 border-faintWhite rounded-xl py-4 px-8 flex flex-row gap-2 items-center",
					isProceeding && "opacity-50",
				)}
				onPress={isProceeding ? undefined : onProceed}>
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
