import "../global.css";
import { Stack } from "expo-router";
import React from "react";
import { StripeContext } from "./lib/stripeContext";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import MenuStore from "./store/menu";

export default function RootLayout() {
	MenuStore.getState().start();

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
