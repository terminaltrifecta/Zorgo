import {
	KeyboardAvoidingView,
	Platform,
	Pressable,
	Text,
	View,
} from "react-native";
import BackButton from "../../components/BackButton";
import TipSelection from "./TipSelection";
import useCartStore from "@zorgo/universal/store/CartStore";

interface CardTipStepProps {
	/** Pre-tip balance due for this payment (cents); tip % options use this as the base. */
	subtotalCents: number;
	onBack: () => void;
	onContinue: () => void;
}

export default function CardTipStep({
	subtotalCents,
	onBack,
	onContinue,
}: CardTipStepProps) {
	const tipCents = useCartStore((s) => s.selectedTip) ?? 0;

	return (
		<KeyboardAvoidingView
			behavior={Platform.OS === "ios" ? "padding" : "height"}
			className="flex-1 p-8"
			style={{ backgroundColor: "#32323C" }}
		>
			<BackButton onPress={onBack} />

			<View className="gap-2 flex-1 justify-end items-center px-2">

				<Text className="text-[128px] font-semibold text-white text-center leading-none">
					${(tipCents / 100).toFixed(2)}
				</Text>

			</View>

			<View className="flex-1 w-full  min-h-[200px]">
				<TipSelection subtotal={subtotalCents} />
			</View>

			<View className="items-center">
				<Pressable
					className="bg-lighterBg rounded-xl py-5 px-10 border-2 border-faintWhite items-center min-w-[280px]"
					onPress={onContinue}
					style={{ elevation: 10 }}
				>
					<Text className="text-2xl font-semibold text-white">
						Continue
					</Text>
				</Pressable>
			</View>
		</KeyboardAvoidingView>
	);
}
