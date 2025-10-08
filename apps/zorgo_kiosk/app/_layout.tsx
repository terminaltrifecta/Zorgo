import "../global.css";
import { Stack } from "expo-router";
import { Mount } from "./components/Mount";
import React from "react";
import { StripeContext } from "./lib/stripeContext";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
	console.log("RootLayout");
	return (
		<SafeAreaProvider>
			<StatusBar hidden={true} />
			<Mount />
			<StripeContext>
				<Stack screenOptions={{ headerShown: false }}>
					<Stack.Screen name="index" />
				</Stack>
			</StripeContext>
		</SafeAreaProvider>
	);
}
