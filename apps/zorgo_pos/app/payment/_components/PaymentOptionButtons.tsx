import { Pressable, Text, View } from "react-native";
import { CashSolid, CreditCardSolid, Phone, Printer, Clock, SkipNext } from "iconoir-react-native";
import { ActivityIndicator } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { twMerge } from "tailwind-merge";

export default function PaymentOptionButtons({
    handleCashPayment,
    handleProceedToPayment,
    cardIntentLoading,
    onPayLater,
    onPrintBill,
}: {
    handleCashPayment: any;
    handleProceedToPayment: () => void;
    cardIntentLoading?: boolean;
    onPayLater: () => void;
    onPrintBill: () => void;
}) {
    return (
        <>
            <PaymentOptionButton text="Pay with Cash" onPress={handleCashPayment} icon={<CashSolid color="white" width={30} height={30} />} />
            <PaymentOptionButton text="Pay with Card" onPress={handleProceedToPayment} icon={cardIntentLoading ? <ActivityIndicator color="white" size="small" /> : <CreditCardSolid color="white" width={30} height={30} />} />
            <PaymentOptionButton
                text="Print Bill"
                onPress={onPrintBill}
                icon={<Printer color="white" width={30} height={30} />}
            />
            <PaymentOptionButton
				text="Skip for now"
				onPress={onPayLater}
				icon={<SkipNext color="black" width={30} height={30} />}
				inverted={true}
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
}: {
	text: string;
	helperText?: string;
	onPress: () => void;
	icon: React.ReactNode;
	inverted?: boolean;
}) {
	return (
		<Pressable
			className={twMerge(
				"bg-primaryBg rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-3",
				inverted ? "bg-white" : "bg-primaryBg",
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
