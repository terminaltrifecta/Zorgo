import "../lib/log";
import "../global.css";
import { Stack } from "expo-router";
import { registerTokenProvider } from "@zorgo/universal/utils/api";
import { DeviceStore } from "@zorgo/native/store";

registerTokenProvider(() => DeviceStore.getState().getToken());
import React, { useEffect, useMemo, useRef } from "react";
import { View } from "react-native";
import MenuStore from "@zorgo/universal/store/MenuStore";
import SessionStore from "@zorgo/native/store/SessionStore";
import { StripeContext } from "@zorgo/native/utils/stripeContext";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import LocationStore, {
	useLocationStore,
} from "@zorgo/universal/store/LocationStore";
import { supabase } from "@zorgo/native/utils/supabase";
import InactivityModal from "../components/InactivityModal";
import { Mount } from "../components/Mount";
import { vars } from "nativewind";
import { BrandingStore } from "@zorgo/universal/store";

import * as WebBrowser from "expo-web-browser";
import Color from "color";

export default function RootLayout() {

	const lastInteraction = useRef(Date.now());

	const branding = BrandingStore((state) => state.branding);

	const primaryColor = branding?.primary_color || "#9D43FF"; // zirple-200
	const backgroundColor = branding?.background_color || "#EBEBEB"; // secondaryBg
	const accentColor = branding?.accent_color || "#6636BF"; // zirple-300

	const primaryText = Color(primaryColor).isLight() ? "#4B4B64" : "#FFFFFF";
	const backgroundText = Color(backgroundColor).isLight() ? "#4B4B64" : "#FFFFFF";
	const accentText = Color(accentColor).isLight() ? "#4B4B64" : "#FFFFFF";

	// update css variable based on branding
	const theme = useMemo(() => vars({
		"--primary": primaryColor,
		"--accent": accentColor,
		"--background": backgroundColor,
		"--background-text": backgroundText,
		"--primary-text": primaryText,
		"--accent-text": accentText,
	}), [branding]);

	return (
		<SafeAreaProvider>
			<View
				style={[theme, { flex: 1 }]}
				onTouchStart={() => {
					lastInteraction.current = Date.now();
				}}
			>
				<StatusBar hidden={true} />
				<StripeContext>
					<Stack screenOptions={{ headerShown: false, animation: "none", gestureEnabled: false, navigationBarHidden: true }}>
						<Stack.Screen name="index" />
					</Stack>
					<Mount />
				</StripeContext>
				<InactivityModal lastInteraction={lastInteraction} />
			</View>
		</SafeAreaProvider>
	);
}