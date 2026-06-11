import { useRouter, useLocalSearchParams, Href } from "expo-router";
import { Text, View, Pressable, Image, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import useCartStore from "@zorgo/universal/store/CartStore";
import { SessionStore } from "@zorgo/native/store";
import StripeStore from "@zorgo/native/store/StripeStore";
import { openConfirmationModal } from "../components/ModalMounter";

const STRIPE_ERROR_MESSAGES: Record<string, string> = {
	card_declined: "Card declined — ask for another payment method.",
	insufficient_funds: "Card declined — insufficient funds.",
	do_not_honor: "Card declined — ask for another card.",
	expired_card: "Card expired — ask for a different card.",
	incorrect_cvc: "Incorrect CVC — check the security code and try again.",
	processing_error: "Payment processing error — please try again.",
};

function getErrorMessage(code?: string | null, declineCode?: string | null): string {
	const key = declineCode ?? code;
	if (key && STRIPE_ERROR_MESSAGES[key]) return STRIPE_ERROR_MESSAGES[key];
	return "Uh-oh, we ran into an unknown error!";
}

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

	const doCancel = () => {
		clearPaymentFailure();
		useCartStore.getState().resetOrder();
		SessionStore.getState().resetSession();
		router.replace("/");
	};

	const handleCancel = () => {
		openConfirmationModal({
			header: "Void order?",
			description: "This will void the entire order. Continue?",
			confirm: { handle: doCancel, text: "Void order", variant: "destructive", dismissMode: "close" },
			reject: { handle: () => {}, text: "Go back", dismissMode: "close" },
		});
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
					{getErrorMessage(paymentFailure?.code, paymentFailure?.declineCode)}
				</Text>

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
