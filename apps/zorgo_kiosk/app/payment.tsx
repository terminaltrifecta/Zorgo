import { Link, useRouter } from "expo-router";
import {
	Text,
	View,
	Pressable,
	TouchableOpacity,
	StyleSheet,
	ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "./components/Image";
import { useEffect, useState } from "react";
import useStripeStore from "./store/stripeStore";
import useCartStore from "./store/cart";
import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";

export default function Payment() {
	const router = useRouter();
	const total = useCartStore((state) => state.total);
	const terminal = useStripeTerminal();
  const paymentStatus = useStripeStore((state) => state.paymentStatus);

	const collectPayment = useStripeStore((state) => state.collectPayment);

	useEffect(() => {
		// creates payment intent and displays it
		collectPayment(terminal);
	}, []);

  useEffect(() => {
    if (paymentStatus === "succeeded") {
      router.push("/success");
    } else if (paymentStatus === "requiresAction") {
      router.push("/payment");
    }
  }, [paymentStatus]);

	return (
		<SafeAreaView className="flex-1 bg-white">
			<TouchableOpacity
				onPress={() => {
					router.dismissTo("/cart");
				}}
			>
				<View
					className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center m-[10px]"
					style={styles.shadow}
				>
					<Image
						className="w-[30px] h-[30px]"
						source={require("./assets/images/back.png")}
					/>
				</View>
			</TouchableOpacity>

			{paymentStatus === "pending" ? (
				<View className="flex-1 justify-center items-center">
					<ActivityIndicator size="large" color="purple" />
				</View>
			) : (
				<View className="flex-1 justify-center items-center">
					<Image
						className="w-[100px] h-[100px] mb-[50px]"
						source={require("./assets/images/tap-card.png")}
					/>
					<Text className="text-fontColor font-[600] text-[60px] text-center">
						${(total / 100).toFixed(2)}
					</Text>
					<Text className="text-fontColor font-[600] text-[40px] text-center">
						Tap, insert, or swipe
					</Text>
				</View>
			)}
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
