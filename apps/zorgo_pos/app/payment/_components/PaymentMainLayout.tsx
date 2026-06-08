import React from "react";
import { View, KeyboardAvoidingView } from "react-native";
import type { Charge } from "@zorgo/universal";
import BackButton from "../../components/BackButton";
import PaymentBreakdown from "./PaymentBreakdown";

export default function PaymentMainLayout({
	charge,
	amount,
	amountPaid = 0,
	tip = 0,
	onBack,
	children,
}: {
	charge: Charge;
	amount: number;
	amountPaid?: number;
	tip?: number;
	onBack: () => void;
	children: React.ReactNode;
}) {
	return (
		<View className="flex-1 bg-primaryBg">
			<BackButton onPress={onBack} />
			<View className="flex-row flex-1 pt-14">
				<PaymentBreakdown
					charge={charge}
					amount={amount}
					amountPaid={amountPaid}
					tip={tip}
				/>
				{React.createElement(
					KeyboardAvoidingView,
					{ behavior: "padding", style: { flex: 1 } },
					children,
				)}
			</View>
		</View>
	);
}
