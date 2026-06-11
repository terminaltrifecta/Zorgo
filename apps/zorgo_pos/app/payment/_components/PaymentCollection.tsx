import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Image, Pressable } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useTerminal } from "@zorgo/native/utils/stripeContext";
import StripeStore, {
	useGetLastPaymentFailure,
	useGetPaymentStatus,
	useSetPaymentStatus,
} from "@zorgo/native/store/StripeStore";

interface PaymentCollectionProps {
	orderId: number;
	totalAmount: number;
	tipCents?: number;
	clientSecret: string;
	onComplete?: () => void;
}

export default function PaymentCollection({
	orderId,
	totalAmount,
	tipCents = 0,
	clientSecret,
	onComplete,
}: PaymentCollectionProps) {
	const router = useRouter();
	const terminal = useTerminal();
	const lastPaymentFailure = useGetLastPaymentFailure();
	const paymentStatus = useGetPaymentStatus();
	const setPaymentStatus = useSetPaymentStatus();
	const [isFocused, setIsFocused] = useState(false);
	const hasStartedPaymentRef = useRef(false);

	const isCollecting = StripeStore((state) => state.isCollecting);
	const simulated = StripeStore((state) => state.simulated);
	const simulatedCard = StripeStore((state) => state.simulatedCard);
	const setSimulatedCard = StripeStore((state) => state.setSimulatedCard);
	const simulatePayment = StripeStore((state) => state.simulatePayment);

	console.log(`[PaymentCollection] render — orderId=${orderId} totalAmount=${totalAmount} paymentStatus=${paymentStatus} isCollecting=${isCollecting} isFocused=${isFocused} hasStarted=${hasStartedPaymentRef.current} hasOnComplete=${!!onComplete}`);

	useEffect(() => {
		console.log(`[PaymentCollection] navEffect fired — paymentStatus=${paymentStatus} isCollecting=${isCollecting} hasStarted=${hasStartedPaymentRef.current}`);

		if (!hasStartedPaymentRef.current) {
			console.log(`[PaymentCollection] navEffect — SKIPPED (hasStarted=false)`);
			return;
		}
		if (isCollecting) {
			console.log(`[PaymentCollection] navEffect — SKIPPED (isCollecting=true)`);
			return;
		}

		if (paymentStatus === "succeeded") {
			console.log(`[PaymentCollection] navEffect — status=succeeded`);
			if (onComplete) {
				onComplete();
			} else {
				router.replace("/payment/success");
			}
		} else if (paymentStatus === "failed" || paymentStatus === "requiresAction") {
			console.log(`[PaymentCollection] navEffect — status=${paymentStatus}, navigating to failure`);
			router.replace(
				orderId ? `/payment/failure?orderId=${orderId}` : "/payment/failure",
			);
		}
	}, [paymentStatus, isCollecting, onComplete, orderId, router, lastPaymentFailure]);

	useFocusEffect(
		useCallback(() => {
			const storeState = StripeStore.getState();
			console.log(`[PaymentCollection] useFocusEffect FOCUS — orderId=${orderId}`);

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
		console.log(`[PaymentCollection] collectEffect fired — isFocused=${isFocused} terminal=${!!terminal} simulated=${simulated} simulatedCard=${simulatedCard} hasStarted=${hasStartedPaymentRef.current}`);

		if (!isFocused || !terminal || !clientSecret) return;
		if (simulated && !simulatedCard) return;
		if (hasStartedPaymentRef.current) return;

		console.log(`[PaymentCollection] collectEffect — STARTING collectPaymentForOrder orderId=${orderId}`);
		hasStartedPaymentRef.current = true;
		StripeStore.getState().collectPaymentForOrder(terminal, orderId, tipCents, clientSecret);

		if (simulated) setSimulatedCard(undefined);
	}, [isFocused, terminal, simulated, simulatedCard, orderId, tipCents, clientSecret]);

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
					Swipe, tap, or insert
				</Text>
			</View>

			{simulated && (
				<View className="flex-row gap-4">
					<Pressable
						className="p-4 bg-green-400 rounded-[15px]"
						onPress={async () => {
							console.log(`[PaymentCollection] Simulate Success pressed`);
							await simulatePayment("success", terminal!);
						}}
					>
						<Text className="text-white font-bold">Simulate Success</Text>
					</Pressable>
					<Pressable
						className="p-4 bg-red-400 rounded-[15px]"
						onPress={async () => {
							console.log(`[PaymentCollection] Simulate Fail pressed`);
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
