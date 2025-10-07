import "../global.css";
import { Stack } from "expo-router";
import { Mount } from "./components/Mount";
import React from "react";
import { StripeContext } from "./lib/stripeContext";

export default function RootLayout() {
	console.log("RootLayout");
	return (
		<>
			{/* <Mount /> */}
			<StripeContext>
				<Stack>
					<Stack.Screen name="index" options={{ headerShown: false }} />
				</Stack>
			</StripeContext>
		</>
	);
}
