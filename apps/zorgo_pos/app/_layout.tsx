import "../lib/log";
import { Stack } from "expo-router";
import "../global.css";
import { registerTokenProvider } from "@zorgo/universal/utils/api";
import { DeviceStore } from "@zorgo/native/store";

registerTokenProvider(() => DeviceStore.getState().getToken());
import { Mount } from "./components/Mount";
import { useMemo } from "react";
import { View } from "react-native";
import { BrandingStore } from "@zorgo/universal/store";
import { StripeContext } from "@zorgo/native/utils/stripeContext";
import { StatusBar } from "expo-status-bar";
import { ModalMounter } from "./components/ModalMounter";
import AppStatusBar from "./components/StatusBar";
import { vars } from "nativewind";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import * as WebBrowser from "expo-web-browser";
import CustomerDisplay from "./components/CustomerDisplay/Viewport";

export const unstable_settings = {
	initialRouteName: "(tabs)",
};

WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {
	const branding = BrandingStore((state) => state.branding);
	const useSecondDisplay = true;

	// update css variable based on branding
	const theme = useMemo(
		() =>
			vars({
				"--primary": branding?.primary_color,
				"--accent": branding?.accent_color,
				"--background": branding?.background_color,
				"--background-text": branding?.background_text,
				"--primary-text": branding?.primary_text,
				"--accent-text": branding?.accent_text,
			}),
		[branding],
	);

	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<View style={[theme, { flex: 1 }]}>
				<StatusBar hidden={true} />
				<StripeContext>
					<AppStatusBar />
					<Stack
						screenOptions={{
							headerShown: false,
							animation: "none",
							gestureEnabled: false,
							navigationBarHidden: true,
						}}>
						<Stack.Screen name="(tabs)" />
						<Stack.Screen name="customer-catalog" options={{ animation: 'slide_from_right' }} />
					</Stack>
					<Mount />
					<ModalMounter />
					<View className="pointer-events-none">
						<CustomerDisplay />
					</View>
				</StripeContext>
			</View>
		</GestureHandlerRootView>
	);
}
