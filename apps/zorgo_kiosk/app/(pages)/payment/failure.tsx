import { Link, useRouter } from "expo-router";
import {
	Text,
	View,
	Pressable,
	TouchableOpacity,
	StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/native/components/Image";
import { useEffect } from "react";
import { CartStore } from "@zorgo";
import SessionStore from "@zorgo/native/store/SessionStore";
import StripeStore from "@zorgo/native/store/StripeStore";

export default function Failure() {
	const router = useRouter();

	// Reset payment status so returning to payment page works correctly
	useEffect(() => {
		StripeStore.getState().setPaymentStatus(null);
	}, []);

	return (
		<SafeAreaView className="flex-1 bg-red-400">
			<View className="gap-6 justify-center flex-1 p-4 items-center w-full">
				<View className="gap-2 items-center">
					<Image
						className="w-[100px] h-[100px] rotate-180"
						source={require("../../../assets/images/thumb-up.png")}
					/>
					<Text className="text-white text-4xl font-bold text-center">
						Uh oh!
					</Text>
				</View>

				<Text className="text-white text-3xl font-bold text-center">
					Something went wrong with your payment.
				</Text>

				<View className="w-3/4 gap-2 flex flex-row">
					<TouchableOpacity
						className="flex-1 p-4 bg-white rounded-lg"
						onPress={() => router.replace("/payment")}>
						<Text className="text-black text-xl font-bold text-center">
							Try again
						</Text>
					</TouchableOpacity>
					<TouchableOpacity
						className="flex-1 p-4 bg-black rounded-lg"
						onPress={() => {
							router.push("/");
							CartStore.getState().resetOrder();
							SessionStore.getState().resetSession();
						}}>
						<Text className="text-white text-xl font-bold text-center">
							Cancel
						</Text>
					</TouchableOpacity>
				</View>
			</View>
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
