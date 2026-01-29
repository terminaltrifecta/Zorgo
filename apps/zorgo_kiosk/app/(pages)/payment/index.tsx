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
import { useEffect, useMemo, useCallback } from "react";
import {
	useCollectPayments,
	useSetPaymentStatus,
	useGetPaymentStatus,
} from "@zorgo/native/store/StripeStore";
import StripeStore from "@zorgo/native/store/StripeStore";
import CartStore from "@zorgo/universal/store/CartStore";
import { useTerminal } from "@zorgo/native/utils/stripeContext";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { NavArrowLeft } from "iconoir-react-native";

export default function Payment() {
	const router = useRouter();
	const terminal = useTerminal();
	const paymentStatus = useGetPaymentStatus();
	const setPaymentStatus = useSetPaymentStatus();
	const logLevel = StripeStore((state) => state.logLevel);

	const simulated = StripeStore((state) => state.simulated);
	const simulatedCard = StripeStore((state) => state.simulatedCard);
	const setSimulatedCard = StripeStore((state) => state.setSimulatedCard);
	const legacyCollectPayment = StripeStore(
		(state) => state.legacyCollectPayment,
	);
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
			CartStore.getState().resetOrder();
			router.push("/payment/success");
		} else if (
			paymentStatus === "failed" ||
			paymentStatus === "requiresAction"
		) {
			router.push("/payment/failure");
		}
	}, [paymentStatus]);

	// Reset payment status when entering the payment page to clear any stale state
	// useFocusEffect runs every time the screen comes into focus, not just on mount
	useFocusEffect(
		useCallback(() => {
			setPaymentStatus(null);
		}, []),
	);

	// calls the collect payment function when payment screen opens
	useEffect(() => {
		if (!terminal) {
			logLevel <= 3 && console.log("Terminal not found");
			return;
		}

		if (simulated && !simulatedCard) {
			logLevel <= 3 && console.log("Simulated card not found");
			return;
		}

		logLevel <= 1 && console.log("Collecting payment");
		legacyCollectPayment(terminal);

		if (simulated) {
			logLevel <= 1 && console.log("Resetting simulated card");
			setSimulatedCard(undefined);
		}
	}, [terminal, simulated, simulatedCard]);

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
