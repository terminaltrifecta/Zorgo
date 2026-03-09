import { useEffect, useRef } from "react";
import {
	View,
	Text,
	Image,
	TouchableOpacity,
	Pressable,
	StyleSheet,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTerminal } from "@zorgo/native/utils/stripeContext";
import StripeStore, {
	useGetPaymentStatus,
	useSetPaymentStatus,
} from "@zorgo/native/store/StripeStore";
import { SessionStore } from "@zorgo/native/store";
import useCartStore from "@zorgo/universal/store/CartStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";

interface PaymentCollectionProps {
	orderId: number;
	totalAmount: number; // in cents, including tax and tip
	onCancel: () => void;
}

export default function PaymentCollection({
	orderId,
	totalAmount,
	onCancel,
}: PaymentCollectionProps) {
	const router = useRouter();
	const terminal = useTerminal();
	const paymentStatus = useGetPaymentStatus();
	const setPaymentStatus = useSetPaymentStatus();
	const collectionStarted = useRef(false);

	const simulated = StripeStore((state) => state.simulated);
	const simulatedCard = StripeStore((state) => state.simulatedCard);
	const setSimulatedCard = StripeStore((state) => state.setSimulatedCard);
	const collectPaymentForOrder = StripeStore(
		(state) => state.collectPaymentForOrder,
	);
	const simulatePayment = StripeStore((state) => state.simulatePayment);
	const updateOrderStatus = useOrderStore((state) => state.updateOrderStatus);

	const tipAmount = useCartStore((state) => state.selectedTip) || 0;

	// Handle payment status changes
	useEffect(() => {
		if (paymentStatus === "succeeded") {
			useCartStore.getState().resetOrder();
			SessionStore.getState().resetSession();
			setPaymentStatus(null);
			router.push("/payment/success");
		} else if (
			paymentStatus === "failed" ||
			paymentStatus === "requiresAction"
		) {
			setPaymentStatus(null);
			router.push(`/payment/failure?orderId=${orderId}`);
		}
	}, [paymentStatus]);

	// Start payment collection when terminal is ready
	useEffect(() => {
		if (!terminal || collectionStarted.current) {
			return;
		}

		if (simulated && !simulatedCard) {
			return;
		}

		// All conditions met - start collecting payment
		collectionStarted.current = true;
		collectPaymentForOrder(terminal, orderId, tipAmount).then(() => {
			if (paymentStatus == "succeeded") {
				updateOrderStatus(orderId, 6); // set the order to paid after successful payment
			}
		});

		if (simulated) {
			setSimulatedCard(undefined);
		}
	}, [terminal, simulated, simulatedCard, orderId, tipAmount]);

	if (!terminal) {
		return (
			<SafeAreaProvider className="flex-1 bg-white justify-center items-center">
				<Text className="text-xl text-[rgb(75,75,100)]">
					Loading Payment System...
				</Text>
			</SafeAreaProvider>
		);
	}

	return (
		<SafeAreaProvider className="flex-1 bg-white p-[30px]">
			<TouchableOpacity className="w-[30px] h-[30px] mr-2.5" onPress={onCancel}>
				<Image
					style={{ width: 30, height: 30 }}
					source={require("../../../assets/images/back-icon.png")}
				/>
			</TouchableOpacity>

			<View className="flex-1 justify-around">
				<Image
					className="mx-auto"
					style={{ width: 150, height: 150 }}
					source={require("../../../assets/images/tap-card.png")}
				/>
				<View>
					<Text className="text-[60px] font-semibold text-[rgb(75,75,100)] text-center">
						${(totalAmount / 100).toFixed(2)}
					</Text>
					<Text className="text-[40px] font-semibold text-[rgb(75,75,100)] text-center">
						Swipe, tap, or insert
					</Text>
				</View>
			</View>

			{/* Simulation controls for development */}
			{simulated && (
				<View className="flex-row mx-auto mt-2.5 absolute bottom-8 left-0 right-0 justify-center gap-4">
					<Pressable
						className="p-4 bg-green-400 rounded-[15px]"
						onPress={async () => {
							await simulatePayment("success", terminal);
						}}>
						<Text className="text-white font-bold text-center">
							Simulate Success
						</Text>
					</Pressable>
					<Pressable
						className="p-4 bg-red-400 rounded-[15px]"
						onPress={async () => {
							await simulatePayment("fail", terminal);
						}}>
						<Text className="text-white font-bold text-center">
							Simulate Failure
						</Text>
					</Pressable>
				</View>
			)}
		</SafeAreaProvider>
	);
}

const styles = StyleSheet.create({
	shadow: {
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.25,
		shadowRadius: 10,
		elevation: 10,
	},
});
