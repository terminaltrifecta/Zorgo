import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Image, Pressable } from "react-native";
import { useFocusEffect } from "expo-router";
import { useTerminal } from "@zorgo/native/utils/stripeContext";
import StripeStore, {
	useGetPaymentStatus,
	useSetPaymentStatus,
} from "@zorgo/native/store/StripeStore";

interface PaymentCollectionProps {
	orderId: number;
	totalAmount: number;
	tipCents?: number;
	clientSecret: string;
	onComplete: () => void;
	onFailure: () => void;
}

export default function PaymentCollection({
	orderId,
	totalAmount,
	tipCents = 0,
	clientSecret,
	onComplete,
	onFailure,
}: PaymentCollectionProps) {
	const terminal = useTerminal();
	const paymentStatus = useGetPaymentStatus();
	const setPaymentStatus = useSetPaymentStatus();
	const [isFocused, setIsFocused] = useState(false);
	const hasStartedPaymentRef = useRef(false);

	const isCollecting = StripeStore((state) => state.isCollecting);
	const readerPaymentStatus = StripeStore((state) => state.readerPaymentStatus);
	const simulated = StripeStore((state) => state.simulated);
	const simulatedCard = StripeStore((state) => state.simulatedCard);
	const setSimulatedCard = StripeStore((state) => state.setSimulatedCard);
	const simulatePayment = StripeStore((state) => state.simulatePayment);

	useEffect(() => {
		if (!hasStartedPaymentRef.current || isCollecting) return;
		if (paymentStatus === "succeeded") onComplete();
		// Anything that is not a success once collection has stopped is a failure the
		// operator has to act on — an unhandled status would otherwise freeze here.
		else if (paymentStatus != null) onFailure();
	}, [paymentStatus, isCollecting, onComplete, onFailure]);

	useFocusEffect(
		useCallback(() => {
			const storeState = StripeStore.getState();
			setIsFocused(true);
			hasStartedPaymentRef.current = false;

			if (!storeState.isCollecting) {
				setPaymentStatus(null);
				storeState.clearPaymentFailure();
			}

			return () => {
				setIsFocused(false);
				hasStartedPaymentRef.current = false;
			};
		}, []),
	);

	useEffect(() => {
		if (!isFocused || !terminal || !clientSecret) return;
		if (simulated && !simulatedCard) return;
		if (hasStartedPaymentRef.current) return;

		hasStartedPaymentRef.current = true;
		StripeStore.getState().collectPaymentForOrder(terminal, orderId, tipCents, clientSecret);

		if (simulated) setSimulatedCard(undefined);
	}, [isFocused, terminal, simulated, simulatedCard, orderId, tipCents, clientSecret]);

	// The reader reports "processing" once a card has actually been presented — the
	// intent-level paymentStatus above says nothing about the hardware.
	const isProcessing = readerPaymentStatus === "processing";

	return (
		<View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 64 }}>
			<Image
				style={{ width: 150, height: 150 }}
				source={require("../assets/contactless.png")}
			/>
			<View style={{ gap: 16 }}>
				<Text className="text-8xl font-semibold text-white text-center">
					${(totalAmount / 100).toFixed(2)}
				</Text>
				<Text className="text-3xl text-white text-center opacity-75">
					{isProcessing ? "Processing — do not remove card" : "Swipe, tap, or insert"}
				</Text>
			</View>

			{simulated && (
				<View className="flex-row gap-4">
					<Pressable
						className="p-4 bg-green-400 rounded-[15px]"
						onPress={async () => {
							await simulatePayment("success", terminal!);
						}}
					>
						<Text className="text-white font-bold">Simulate Success</Text>
					</Pressable>
					<Pressable
						className="p-4 bg-red-400 rounded-[15px]"
						onPress={async () => {
							await simulatePayment("fail", terminal!);
						}}
					>
						<Text className="text-white font-bold">Fail</Text>
					</Pressable>
				</View>
			)}
		</View>
	);
}
