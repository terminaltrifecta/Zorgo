import { Pressable, Text, View, ActivityIndicator } from "react-native";
import {
	CashSolid,
	CreditCardSolid,
	Printer,
	SkipNext,
	Divide,
} from "iconoir-react-native";
import { twMerge } from "tailwind-merge";

export default function PaymentOptionButtons({
	onCash,
	onCard,
	cardIntentLoading,
	onSplit,
	onPayLater,
	onPrintBill,
}: {
	onCash: () => void;
	onCard: () => void;
	cardIntentLoading?: boolean;
	onSplit?: () => void;
	onPayLater: () => void;
	onPrintBill: () => void;
}) {
	return (
		<>
			{onSplit && (
				<PaymentOptionButton
					text="Split Payment"
					onPress={onSplit}
					icon={<Divide color="white" width={30} height={30} />}
					primaryBg
				/>
			)}
			<PaymentOptionButton
				text="Pay with Cash"
				onPress={onCash}
				icon={<CashSolid color="white" width={30} height={30} />}
			/>
			<PaymentOptionButton
				text="Pay with Card"
				onPress={onCard}
				icon={
					cardIntentLoading ? (
						<ActivityIndicator color="white" size="small" />
					) : (
						<CreditCardSolid color="white" width={30} height={30} />
					)
				}
			/>
			<PaymentOptionButton
				text="Print Bill"
				onPress={onPrintBill}
				icon={<Printer color="white" width={30} height={30} />}
			/>
			<PaymentOptionButton
				text="Skip for now"
				onPress={onPayLater}
				icon={<SkipNext color="black" width={30} height={30} />}
				inverted
			/>
		</>
	);
}

function PaymentOptionButton({
	text,
	helperText,
	onPress,
	icon,
	inverted = false,
	primaryBg = false,
}: {
	text: string;
	helperText?: string;
	onPress: () => void;
	icon: React.ReactNode;
	inverted?: boolean;
	primaryBg?: boolean;
}) {
	return (
		<Pressable
			className={twMerge(
				"rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-3",
				inverted ? "bg-white" : primaryBg ? "bg-primary" : "bg-primaryBg",
			)}
			onPress={onPress}
			style={{ elevation: 10 }}>
			{icon}
			<View className="shrink">
				<Text
					className={twMerge(
						"text-xl font-semibold",
						inverted ? "text-primaryBg" : "text-white",
					)}>
					{text}
				</Text>
				{helperText ? (
					<Text
						className={twMerge(
							"text-sm opacity-60",
							inverted ? "text-primaryBg" : "text-white",
						)}>
						{helperText}
					</Text>
				) : null}
			</View>
		</Pressable>
	);
}
