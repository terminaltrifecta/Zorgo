import { useRouter, useFocusEffect } from "expo-router";
import {
	Text,
	View,
	Pressable,
	TouchableOpacity,
	StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/native/components/Image";
import { useEffect, useMemo, useCallback, useRef, useState } from "react";
import {
	useSetPaymentStatus,
	useGetPaymentStatus,
} from "@zorgo/native/store/StripeStore";
import StripeStore from "@zorgo/native/store/StripeStore";
import CartStore from "@zorgo/universal/store/CartStore";
import OrderStore from "@zorgo/universal/store/OrderStore";
import { ORDER_STORE_CONSTANTS } from "@zorgo/universal/constants";
import { useTerminal } from "@zorgo/native/utils/stripeContext";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { NavArrowLeft } from "iconoir-react-native";

export default function Payment() {
	const router = useRouter();
	const terminal = useTerminal();
	const paymentStatus = useGetPaymentStatus();
	const setPaymentStatus = useSetPaymentStatus();
	const [isFocused, setIsFocused] = useState(false);
	const hasStartedPaymentRef = useRef(false);

	const simulated = StripeStore((state) => state.simulated);
	const simulatedCard = StripeStore((state) => state.simulatedCard);
	const setSimulatedCard = StripeStore((state) => state.setSimulatedCard);
	const simulatePayment = StripeStore((state) => state.simulatePayment);

	const cartItems = CartStore((state) => state.workingOrder.items);
	const total = useMemo(() => {
		return cartItems.reduce(
			(total, item) => total + calculateItemPrice(item),
			0,
		);
	}, [cartItems]);

	// Navigate based on payment result
	// Note: We don't reset paymentStatus here - the destination pages handle that
	useEffect(() => {
		if (paymentStatus === "succeeded") {
			// Payment success page already resets the order; doing it here can race with
			// any other in-flight payment attempt and cause "Order must contain items".
			router.replace("/payment/success");
		} else if (
			paymentStatus === "failed" ||
			paymentStatus === "requiresAction"
		) {
			router.replace("/payment/failure");
		}
	}, [paymentStatus]);

	// Reset payment status when entering the payment page to clear any stale state
	// useFocusEffect runs every time the screen comes into focus, not just on mount
	useFocusEffect(
		useCallback(() => {
			setIsFocused(true);
			hasStartedPaymentRef.current = false;

			// CRITICAL: never clear status while a payment attempt is in-flight
			if (StripeStore.getState().paymentStatus !== "processing") {
				setPaymentStatus(null);
			}

			return () => {
				setIsFocused(false);
				hasStartedPaymentRef.current = false;
			};
		}, []),
	);

	// calls the collect payment function when payment screen opens
	useEffect(() => {
		// Only allow automatic payment start while thip[ays screen is focused.
		// NOTE: useEffect can run before useFocusEffect; using state makes this reliable.
		if (!isFocused) {
			return;
		}

		if (!terminal) return;
		if (simulated && !simulatedCard) return;

		// Only start once per focus session.
		if (hasStartedPaymentRef.current) return;

		hasStartedPaymentRef.current = true;

		// Same two steps the POS takes, just performed here because the kiosk arrives at
		// this screen with an unsaved cart rather than an existing order. createPosOrder
		// writes the id back to CartStore, so a retry reuses the row instead of duplicating it.
		void (async () => {
			try {
				const orderId = await OrderStore.getState().createPosOrder(
					undefined,
					ORDER_STORE_CONSTANTS.KIOSK_METHOD_ID,
				);
				await StripeStore.getState().collectPaymentForOrder(
					terminal,
					orderId,
					CartStore.getState().selectedTip || 0,
				);
			} catch (error) {
				console.error("[KioskPayment] could not start payment", error);
				setPaymentStatus("failed");
			}
		})();

		if (simulated) setSimulatedCard(undefined);
	}, [isFocused, terminal, simulated, simulatedCard]);

	if (!terminal) {
		return (
			<SafeAreaView className="flex-1 bg-white justify-center items-center">
				<Text>Loading Payment System...</Text>
			</SafeAreaView>
		);
	}

	return (
		<SafeAreaView className="flex-1 bg-white">
			<TouchableOpacity
				onPress={() => {
					router.dismissTo("/cart");
				}}>
				<View
					className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center m-[10px]"
					style={styles.shadow}>
					<NavArrowLeft width={30} height={30} color="black" strokeWidth={3} />
				</View>
			</TouchableOpacity>

			{/* {paymentStatus === "pending" ? (
        <View className="flex-1 justify-center items-center">
          <ActivityIndicator size="large" color="purple" />
        </View>
      ) : ( */}
			<View className="flex-1 justify-center items-center">
				<Image
					className="w-[100px] h-[100px] mb-[50px]"
					source={require("../../../assets/images/tap-card.png")}
				/>
				<Text className="text-fontColor font-[600] text-[60px] text-center">
					${((total / 100) * 1.06).toFixed(2)}
				</Text>
				<Text className="text-fontColor font-[600] text-[40px] text-center">
					Tap, insert, or swipe
				</Text>
			</View>

			{simulated && (
				<Pressable
					onPress={async () => {
						await simulatePayment("success", terminal);
					}}
					className="absolute right-12 bottom-8  w-24 h-16 rounded-[15px] bg-green-400">
					<Text className="font-bold  text-white text-center align-middle h-full">
						Success
					</Text>
				</Pressable>
			)}

			{simulated && (
				<Pressable
					onPress={async () => {
						await simulatePayment("fail", terminal);
					}}
					className="absolute left-12 bottom-8  w-24 h-16 rounded-[15px] bg-red-400">
					<Text className="font-bold  text-white text-center align-middle h-full">
						Fail
					</Text>
				</Pressable>
			)}
			{/* )} */}
		</SafeAreaView>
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
