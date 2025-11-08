import "../global.css";
import { Stack } from "expo-router";
import React, { useEffect } from "react";
import { StripeContext, MenuStore, SessionStore, CartStore } from "@zorgo/shared";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
	useEffect(() => {
		MenuStore.getState().start();
		SessionStore.getState().start();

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
