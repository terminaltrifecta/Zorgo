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
import useSessionStore, { useGetUser } from "@zorgo/native/store/SessionStore";
import useLocationStore, { useGetSelectedLocation } from "@zorgo/universal/store/LocationStore";

export default function Index() {
	const router = useRouter();
	const user = useSessionStore((state) => state.user);
	const selectedLocation = useLocationStore((state) => state.selectedLocation);
	const hasSelectedLocation = (selectedLocation?.location_id ?? 0) > 0;

	// If user is logged out OR no location is selected, show a warning screen
	if (!user || !hasSelectedLocation) {
		return (
			<SafeAreaView className="flex-1 bg-white">
				{/* Settings button - always accessible */}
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

				<View className="flex-1 justify-center items-center px-12">
					<Text className="text-5xl font-bold text-fontColor mb-6 text-center h-16">
						Uh-oh! Something went wrong.
					</Text>
					<Text className="text-2xl text-gray-500 text-center mb-8">
						{!user
							? "Please contact a staff member to sign in and enable this kiosk."
							: "Please select a location in Settings."}
					</Text>
					<TouchableOpacity
						className="bg-zirple-200 px-8 py-4 rounded-xl"
						onPress={() => router.push("/settings/settingsPasscode")}
					>
						<Text className="text-white text-xl font-bold">
							{!user ? "Go to Sign In" : "Select Location"}
						</Text>
					</TouchableOpacity>
				</View>
			</SafeAreaView>
		);
	}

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
