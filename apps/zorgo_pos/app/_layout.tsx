import { Stack } from "expo-router";
import "../global.css";
import { Mount } from "./components/Mount";
import { useEffect, useRef } from "react";
import { CartStore, LocationStore, MenuStore } from "@zorgo/universal/store";
import { OrderStore, SessionStore } from "@zorgo/native/store";
import { supabase } from "@zorgo/native/utils";
import { StatusBar } from "expo-status-bar";
import { ModalMounter } from "./components/ModalMounter";
export const unstable_settings = {
	initialRouteName: "index",
};

import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {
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
