import { useRouter } from "expo-router";
import { Text, Pressable, Image, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect } from "react";
import useCartStore from "@zorgo/universal/store/CartStore";
import { SessionStore } from "@zorgo/native/store";

export default function Success() {
	const router = useRouter();
	const resetOrder = useCartStore((state) => state.resetOrder);

	useEffect(() => {
		// Auto-redirect after 3 seconds
		const timeout = setTimeout(() => {
			resetOrder();
			SessionStore.getState().resetSession();
			router.replace("/");
		}, 3000);

		return () => clearTimeout(timeout);
	}, []);

	const handlePress = () => {
		resetOrder();
		SessionStore.getState().resetSession();
		router.replace("/");
	};

	return (
		<SafeAreaView className="flex-1 bg-[rgb(67,233,153)]">
			<Pressable
				className="flex-1 justify-center items-center w-[80%] ml-auto mr-auto"
				onPress={handlePress}>
				<Image
					className="w-[100px] h-[100px] mb-[50px]"
					source={require("../../assets/images/thumb-up.png")}
					style={styles.image}
				/>
				<Text className="text-white font-semibold text-[40px] text-center mb-[10px]">
					Payment Successful!
				</Text>
				<Text className="text-white font-semibold text-[24px] text-center">
					Tap anywhere to continue
				</Text>
			</Pressable>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	image: {
		width: 100,
		height: 100,
	},
});
