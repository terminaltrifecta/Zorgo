import { Stack } from "expo-router";
import "../global.css";
import { Mount } from "./components/Mount";
import { useEffect, useRef } from "react";
import { CartStore, LocationStore, MenuStore } from "@zorgo/universal/store";
import { OrderStore, SessionStore } from "@zorgo/native/store";
import { supabase } from "@zorgo/native/utils";
import { StatusBar } from "expo-status-bar";
import * as NavigationBar from "expo-navigation-bar";
import { ModalMounter } from "./components/ModalMounter";
export const unstable_settings = {
	initialRouteName: "index",
};

export default function RootLayout() {
	const user = SessionStore((state) => state.user);
	const franchiseId = LocationStore((state) => state.franchiseId);
	const locationId = LocationStore(
		(state) => state.selectedLocation?.location_id
	);

	// these start right away so user can select a location
	useEffect(() => {
		LocationStore.getState().setSupabaseClient(supabase);
		SessionStore.getState().start();
	}, []);

	// get locations + franchises once logged in
	useEffect(() => {
		if (user) {
			LocationStore.getState().initialize(user);
		}
	}, [user]);

	// menu store locked behind selected franchise id
	useEffect(() => {
		if (!franchiseId) {
			return;
		}

		MenuStore.getState().setFranchiseId(franchiseId);
		MenuStore.getState().start();
	}, [franchiseId]);

	useEffect(() => {
		if (locationId) {
			CartStore.getState().setLocationId(locationId);
		}
	}, [locationId]);


	return (
		<>
			<StatusBar hidden={true} />
			<Stack screenOptions={{ headerShown: false }}>
				<Stack.Screen name="index" />
			</Stack>
			<Mount />
			{/* Global modal host (reads ModalStore.stack and renders top modal) */}
			<ModalMounter />
		</>
	);
}
