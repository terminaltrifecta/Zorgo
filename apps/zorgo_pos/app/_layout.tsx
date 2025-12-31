import { Stack } from "expo-router";
import "../global.css";
import { Mount } from "./components/Mount";
import { useEffect, useRef } from "react";
import { CartStore, LocationStore, MenuStore } from "@zorgo/universal/store";
import { OrderStore, SessionStore } from "@zorgo/native/store";
import { supabase } from "@zorgo/native/utils";

export const unstable_settings = {
	initialRouteName: "index",
};

export default function RootLayout() {
	return (
		<>
			<Stack screenOptions={{ headerShown: false }}>
				<Stack.Screen name="index" />
			</Stack>
			<Mount />
		</>
	);
}
