import { Pressable, Text, View, type ViewStyle } from "react-native";
import {
	CashSolid,
	CreditCardSolid,
	SkipNext,
	Divide,
} from "iconoir-react-native";
import { twMerge } from "tailwind-merge";

export default function PaymentOptionButtons({
	onCash,
	onCard,
	onSplit,
	onPayLater,
}: {
	onCash: () => void;
	onCard: () => void;
	onSplit?: () => void;
	onPayLater: () => void;
}) {
	return (
		<View className="w-full gap-3">
			<View className="flex-row gap-3 w-full">
				<PayBtn
					text="Cash"
					onPress={onCash}
					icon={<CashSolid color="white" width={26} height={26} />}
				/>
				<PayBtn
					text="Card"
					onPress={onCard}
					icon={<CreditCardSolid color="white" width={26} height={26} />}
				/>
			</View>
			<View className="flex-row gap-3 w-full">
				{onSplit && (
					<PayBtn
						text="Split"
						onPress={onSplit}
						icon={<Divide color="white" width={26} height={26} />}
					/>
				)}
				<PayBtn
					text="Skip for now"
					onPress={onPayLater}
					icon={<SkipNext color="#32323C" width={26} height={26} />}
					inverted
				/>
			</View>
		</View>
	);
}

function PayBtn({
	text,
	onPress,
	icon,
	inverted = false,
}: {
	text: string;
	onPress: () => void;
	icon: React.ReactNode;
	inverted?: boolean;
}) {
	const cellStyle: ViewStyle = {
		flex: 1,
		flexBasis: 0,
		minWidth: 0,
		elevation: 10,
	};

	return (
		<Pressable
			className={twMerge(
				"rounded-xl p-4 border-2 border-faintWhite flex-row items-center justify-center gap-3 active:opacity-70",
				inverted ? "bg-white border-white" : "bg-lighterBg",
			)}
			onPress={onPress}
			style={cellStyle}
		>
			<View className="shrink-0">{icon}</View>
			<Text
				className={twMerge(
					"text-xl font-semibold shrink min-w-0",
					inverted ? "text-primaryBg" : "text-white",
				)}
				numberOfLines={1}
			>
				{text}
			</Text>
		</Pressable>
	);
}
