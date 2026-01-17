import { useRouter } from "expo-router";
import {
	Text,
	View,
	Pressable,
	TouchableOpacity,
	StyleSheet,
	Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/native/components/Image";
import useSessionStore from "@zorgo/native/store/SessionStore";
import useLocationStore from "@zorgo/universal/store/LocationStore";
import { BrandingStore } from "@zorgo/universal/store";
import { vars } from "nativewind";
import { useMemo } from "react";
import Color from "color";
import PulsingIcon from "../components/PulsingIcon";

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

	
	// branding colors
	const branding = BrandingStore((state) => state.branding);
	const primaryColor = branding?.primary_color || "#9D43FF";
	const backgroundColor = branding?.background_color || "#EBEBEB";
	
	const theme = useMemo(() => vars({
		"--primary": primaryColor,
		"--primary-text": Color(primaryColor).isLight() ? "#4B4B64" : "#FFFFFF",
		"--background": backgroundColor,
		"--background-text": Color(backgroundColor).isLight() ? "#4B4B64" : "#FFFFFF",
		

	}), [branding]);



	// hints
	const hints = [
		"Try ordering on our website next time! Make your life easier!",
		"This kiosk is powered by Zorgo! Like what you see? Learn more at www.zorgotech.com."
	];
	const hint = hints[Math.floor(Math.random() * hints.length)];
	
	return (
		<SafeAreaView className="flex-1 bg-white" style={theme}>

			<TouchableOpacity
				onPress={() => {
					router.push("/settings/settingsPasscode");
				}}
			>
				<View
					className="w-[60px] h-[60px] bg-white rounded-2xl justify-center items-center m-5 ml-auto"
					style={styles.shadow}
				>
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
				<PulsingIcon
					src={require("../assets/images/tap.png")}
					size={100}
				/>
				<Text className="text-fontColor font-semibold text-[40px] text-center mt-[50px]">
					Tap <Text className="text-primary">anywhere</Text> to {"\n"} begin
					your order.
				</Text>
			</Pressable>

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
