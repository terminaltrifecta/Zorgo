import "../global.css";
import { Stack } from "expo-router";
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

export default function RootLayout() {

	const lastInteraction = useRef(Date.now());

	const branding = BrandingStore((state) => state.branding);
	
    // update css variable based on branding
    const theme = useMemo(() => vars({
        "--primary": branding?.primary_color || "#000000",
        "--accent": branding?.accent_color || "#000000",
        "--background": branding?.background_color || "#000000",
        "--text": branding?.text_color || "#000000",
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
					<Stack screenOptions={{ headerShown: false }}>
						<Stack.Screen name="index" />
					</Stack>
					<Mount />
				</StripeContext>
				<InactivityModal lastInteraction={lastInteraction} />
			</View>
		</SafeAreaProvider>
	);
}