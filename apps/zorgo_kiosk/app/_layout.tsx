import "../global.css";
import { Stack } from "expo-router";
import React, { useEffect } from "react";
import MenuStore from "@zorgo/universal/store/MenuStore";
import SessionStore from "@zorgo/native/store/SessionStore";
import { StripeContext } from "@zorgo/native/utils/stripeContext";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
	useEffect(() => {
		MenuStore.getState().start();
		SessionStore.getState().start();

		SessionStore.getState().franchiseId &&
			MenuStore.getState().setFranchiseId(SessionStore.getState().franchiseId!);
	}, []);

	return (
		<SafeAreaProvider>
			<StatusBar hidden={true} />
			<StripeContext>
				<Stack screenOptions={{ headerShown: false }}>
					<Stack.Screen name="index" />
				</Stack>
			</StripeContext>
		</SafeAreaProvider>
	);
}
