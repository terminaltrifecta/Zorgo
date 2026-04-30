import { useRouter, useLocalSearchParams, Href } from "expo-router";
import { Text, View, Pressable, Image, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import useCartStore from "@zorgo/universal/store/CartStore";
import { SessionStore } from "@zorgo/native/store";
import StripeStore from "@zorgo/native/store/StripeStore";

export default function Failure() {
	const router = useRouter();
	const params = useLocalSearchParams<{ orderId?: string }>();
	const orderId = params.orderId;
	const paymentFailure = StripeStore((state) => state.lastPaymentFailure);
	const clearPaymentFailure = StripeStore((state) => state.clearPaymentFailure);

	const handleTryAgain = () => {
		clearPaymentFailure();
		if (orderId) {
			router.push(`/payment?orderId=${orderId}` as Href);
		} else {
			router.push("/payment" as Href);
		}
	};

	const handleCancel = () => {
		clearPaymentFailure();
		useCartStore.getState().resetOrder();
		SessionStore.getState().resetSession();
		router.replace("/");
	};

	return (
		<SafeAreaView className="flex-1 bg-red-400">
			<View className="gap-6 justify-center flex-1 p-4 items-center w-full">
				<View className="gap-2 items-center">
					<Image
						className="w-[100px] h-[100px]"
						style={[styles.image, { transform: [{ scaleY: -1 }] }]}
						source={require("../../assets/images/thumb-up.png")}
					/>
					<Text className="text-white text-4xl font-bold text-center">
						Uh oh!
					</Text>
				</View>

				<Text className="text-white text-3xl font-bold text-center">
					{paymentFailure?.message || "Something went wrong with your payment."}
				</Text>
				{paymentFailure?.code ? (
					<Text className="text-white text-xl text-center opacity-80">
						Code: {paymentFailure.code}
					</Text>
				) : null}
				{paymentFailure?.declineCode ? (
					<Text className="text-white text-lg text-center opacity-70">
						Decline: {paymentFailure.declineCode}
					</Text>
				) : null}

				<View className="w-3/4 gap-2 flex flex-row">
					<Pressable
						className="flex-1 p-4 bg-white rounded-lg"
						onPress={handleTryAgain}
						style={({ pressed }) => pressed && { opacity: 0.8 }}
					>
						<Text className="text-black text-xl font-bold text-center">
							Try again
						</Text>
					</Pressable>
					<Pressable
						className="flex-1 p-4 bg-black rounded-lg"
						onPress={handleCancel}
						style={({ pressed }) => pressed && { opacity: 0.8 }}
					>
						<Text className="text-white text-xl font-bold text-center">
							Cancel
						</Text>
					</Pressable>
				</View>
			</View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	image: {
		width: 100,
		height: 100,
	},
});
