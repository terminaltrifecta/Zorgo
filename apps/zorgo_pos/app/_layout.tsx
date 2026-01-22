import { Stack } from "expo-router";
import "../global.css";
import { Mount } from "./components/Mount";
import { useEffect, useMemo } from "react";
import { BrandingStore, CartStore, LocationStore, MenuStore } from "@zorgo/universal/store";
import { OrderStore, SessionStore } from "@zorgo/native/store";
import { supabase } from "@zorgo/native/utils";
import { StatusBar } from "expo-status-bar";
import { ModalMounter } from "./components/ModalMounter";
import { vars } from "nativewind";
import { View } from "react-native";

export const unstable_settings = {
	initialRouteName: "index",
};

import * as WebBrowser from "expo-web-browser";
import Color from "color";

WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {

	const branding = BrandingStore((state) => state.branding);

	const primaryColor = branding?.primary_color || "#9D43FF"; // zirple-200
	const backgroundColor = branding?.background_color || "#EBEBEB"; // secondaryBg
	const accentColor = branding?.accent_color || "#6636BF"; // zirple-300

	const primaryText = Color(primaryColor).isLight() ? "#4B4B64" : "#FFFFFF";
	const backgroundText = Color(backgroundColor).isLight() ? "#4B4B64" : "#FFFFFF";
	const accentText = Color(accentColor).isLight() ? "#4B4B64" : "#FFFFFF";	

    // update css variable based on branding
    const theme = useMemo(() => vars({
        "--primary": branding?.primary_color,
        "--accent": branding?.accent_color,
        "--background": branding?.background_color,
        "--background-text": branding?.background_text,
        "--primary-text": branding?.primary_text,
		"--accent-text": branding?.accent_text,
      }), [branding]);

	return (
		<View style={[theme, { flex: 1 }]}>
			<StatusBar hidden={true} />
			<Stack screenOptions={{ headerShown: false }}>
				<Stack.Screen name="index" />
			</Stack>
			<Mount />
			{/* Global modal host (reads ModalStore.stack and renders top modal) */}
			<ModalMounter />
		</View>
	);
}
