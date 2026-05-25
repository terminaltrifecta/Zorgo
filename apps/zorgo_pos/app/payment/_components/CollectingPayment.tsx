import { SafeAreaProvider } from "react-native-safe-area-context";
import { ActivityIndicator, Text } from "react-native";
import PaymentCollection from "./PaymentCollection";

export default function CollectingPayment({
	cardClientSecret,
	orderId,
	totalWithTip,
	tipCents,
	onCancel,
	onSuccess,
}: {
	cardClientSecret: string | null;
	orderId: number;
	totalWithTip: number;
	tipCents: number;
	onCancel: () => void;
	onSuccess: () => void;
}) {
	if (!cardClientSecret) {
		return (
			<SafeAreaProvider
				className="flex-1 justify-center items-center gap-4"
				style={{ backgroundColor: "#32323C" }}
			>
				<ActivityIndicator color="white" size="large" />
				<Text className="text-white text-xl">Preparing card payment…</Text>
			</SafeAreaProvider>
		);
	}

	return (
		<PaymentCollection
			key="standard"
			orderId={orderId}
			totalAmount={totalWithTip}
			tipCents={tipCents}
			clientSecret={cardClientSecret}
			onCancel={onCancel}
			onComplete={onSuccess}
		/>
	);
}
