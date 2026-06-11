import { View, Text } from "react-native";
import PaymentFooter from "./PaymentFooter";

export default function ChangeDue({
	cashGiven,
	chargedAmount,
	onDone,
}: {
	cashGiven: number;
	chargedAmount: number;
	onDone: () => void;
}) {
	const change = cashGiven - chargedAmount;
	if (change <= 0) return null;

	return (
		<View className="flex-1 bg-primaryBg">
			<View className="flex-1 items-center justify-center">
				<Text className="text-white/35 text-[11px] uppercase tracking-widest mb-1">
					Change Due
				</Text>
				<Text
					className="text-white font-semibold text-center leading-none"
					style={{ fontSize: 128 }}
				>
					${(change / 100).toFixed(2)}
				</Text>
			</View>
			<PaymentFooter label="Done" onPress={onDone} />
		</View>
	);
}
