import { useRouter } from "expo-router";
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

export default function Success() {
	const router = useRouter();
	const resetOrder = CartStore((state) => state.resetOrder);

	// Reset payment status so returning to payment page works correctly
	useEffect(() => {
		StripeStore.getState().setPaymentStatus(null);
	}, []);

	useEffect(() => {
		setTimeout(() => {
			router.replace("/");
			resetOrder();
			SessionStore.getState().resetSession();
		}, 3000);
	}, []);

	return (
		<SafeAreaView className="flex-1 bg-[rgb(67,233,153)]">
			<Pressable
				className="flex-1 justify-center items-center w-[80%] ml-auto mr-auto"
				onPress={() => router.push("/")}>
				<Image
					className="w-[100px] h-[100px] mb-[50px]"
					source={require("../../../assets/images/thumb-up.png")}
				/>
				<Text className="text-white font-[600] text-[40px] text-center mb-[10px]">
					Payment Successful!
				</Text>
				<Text className="text-white font-[600] text-[30px] text-center">
					Expect a text from us when {"\n"} your order is ready.
				</Text>
			</Pressable>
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
