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

export default function Index() {
	const router = useRouter();
	return (
		<SafeAreaView className="flex-1 bg-white">
			<TouchableOpacity
				onPress={() => {
					router.push("/settings/settingsPasscode");
				}}
			>
				<View
					className="w-[60px] h-[60px] bg-white rounded-[20px] justify-center items-center m-[20px] ml-auto"
					style={styles.shadow}
				>
					<Image
						className="w-[40px] h-[40px]"
						source={require("../assets/images/settings.png")}
					/>
				</View>
			</TouchableOpacity>

			<Pressable
				className="flex-1 justify-center items-center"
				onPress={() => router.push("/phone")}
			>
				<Image
					className="w-[100px] h-[100px] mb-[50px]"
					source={require("../assets/images/tap.png")}
				/>
				<Text className="text-fontColor font-[600] text-[40px] text-center">
					Tap <Text className="text-zirple-200">anywhere</Text> to {"\n"} begin
					your order.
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
