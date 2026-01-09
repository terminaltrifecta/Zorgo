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

WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {


	const branding = BrandingStore((state) => state.branding);
	
    // update css variable based on branding
    const theme = useMemo(() => vars({
        "--primary": branding?.primary_color || "#000000",
        "--accent": branding?.accent_color || "#000000",
        "--background": branding?.background_color || "#000000",
        "--text": branding?.text_color || "#000000",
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
