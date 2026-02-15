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
import useSessionStore from "@zorgo/native/store/SessionStore";
import useLocationStore from "@zorgo/universal/store/LocationStore";


export default function Index() {



	const router = useRouter();
	const user = useSessionStore((state) => state.user);
	const selectedLocation = useLocationStore((state) => state.selectedLocation?.location_id);
	const franchiseId = useLocationStore((state) => state.franchiseId);

	// If user is logged out OR no location is selected, show a warning screen
	if (!user || !selectedLocation) {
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
					<Text className="text-5xl font-bold text-fontColor mb-6 text-center">
						Uh-oh! We're missing something.
					</Text>
					<Text className="text-2xl text-gray-500 text-center mb-8">
						{!user
							? "Please contact a staff member to sign in and enable this kiosk."
							: "Please select a location in Settings."}
					</Text>
					<TouchableOpacity
						className="bg-primary px-8 py-4 rounded-xl"
						onPress={() => router.push("/settings/settingsPasscode")}
					>
						<Text className="text-primaryText text-xl font-bold">
							{!user ? "Go to Sign In" : "Select Location"}
						</Text>
					</TouchableOpacity>
				</View>
			</SafeAreaView>
		);
	}

	// hints
	const hints = [
		"Try ordering on our website next time! Make your life easier!",
		"This kiosk is powered by Zorgo! Like what you see? Learn more at www.zorgotech.com."
	];
	const hint = hints[Math.floor(Math.random() * hints.length)];
	
	return (
		<SafeAreaView className="flex-1 bg-white">

			<TouchableOpacity onPress={() => {router.push("/settings/settingsPasscode")}}>
				<View className="p-10 ml-auto">
					<Image
						className="w-10 h-10"
						source={require("../assets/images/settings.png")}
					/>
				</View>
			</TouchableOpacity>

			

			<Pressable
				className="flex-1 justify-center items-center"
				onPress={() => router.push("/phone")}
			>
				
				<Text className="text-fontColor font-semibold text-[40px] text-center mt-[50px]">
					Tap <Text className="text-primary">anywhere</Text> to {"\n"} begin
					your order.
				</Text>
			</Pressable>

			{/* TEMP DEBUG: confirm kiosk has franchiseId + branding */}
			<View className="px-8 pt-2">
				<Text className="text-xs text-gray-400" selectable>
					loc_id={String(selectedLocation)}
					{"  "}
					franchise_id={String(franchiseId)}
				</Text>
				
			</View>

			<View className="w-3/4 mx-auto bg-background p-4 px-8 rounded-2xl">
				<Text className="text-3xl font-semibold text-fontColor opacity-50">Pssssst...</Text>
				<Text className="text-xl text-fontColor font-semibold">{hint}</Text>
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
