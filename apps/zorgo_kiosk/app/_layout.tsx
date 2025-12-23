import "../global.css";
import { Stack } from "expo-router";
import React, { useEffect, useRef } from "react";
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
import CartStore from "@zorgo/universal/store/CartStore";

export default function RootLayout() {
	const franchiseId = useLocationStore((state) => state.franchiseId);
	const locationId = useLocationStore((state) => state.selectedLocation?.location_id);
	const lastInteraction = useRef(Date.now());

	// these start right away so user can select a location
	useEffect(() => {
		LocationStore.getState().setSupabaseClient(supabase);
		SessionStore.getState().start();
		LocationStore.getState().initialize();
	}, []);

	// menu store locked behind selected franchise id
	useEffect(() => {
		if (!franchiseId) {
			return;
		}
		MenuStore.getState().setFranchiseId(franchiseId);
		MenuStore.getState().start();

		console.log("franchiseId", franchiseId);
		console.log("Menu Store Franchise ID", MenuStore.getState().franchiseId);
	}, [franchiseId]);

	useEffect(() => {
		if (locationId) {
			CartStore.getState().setLocationId(locationId);
		}
	}, [locationId]);

	return (
		<SafeAreaProvider>
			<View
				style={{ flex: 1 }}
				onTouchStart={() => {
					lastInteraction.current = Date.now();
				}}
			>
				<StatusBar hidden={true} />
				<StripeContext>
					<Stack screenOptions={{ headerShown: false }}>
						<Stack.Screen name="index" />
					</Stack>
				</StripeContext>
				<InactivityModal lastInteraction={lastInteraction} />
			</View>
		</SafeAreaProvider>
	);
}