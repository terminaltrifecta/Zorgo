import { View, Text, ActivityIndicator } from "react-native";
import PaymentCollection from "./PaymentCollection";

export default function CollectingPayment({
	cardClientSecret,
	orderId,
	totalWithTip,
	tipCents,
	onSuccess,
	onFailure,
}: {
	cardClientSecret: string | null;
	orderId: number;
	totalWithTip: number;
	tipCents: number;
	onSuccess: () => void;
	onFailure: () => void;
}) {
	if (!cardClientSecret) {
		return (
			<View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 16 }}>
				<ActivityIndicator color="white" size="large" />
				<Text className="text-white text-xl">Preparing card payment…</Text>
			</View>
		);
	}

	return (
		<PaymentCollection
			key="standard"
			orderId={orderId}
			totalAmount={totalWithTip}
			tipCents={tipCents}
			clientSecret={cardClientSecret}
			onComplete={onSuccess}
			onFailure={onFailure}
		/>
	);
}
