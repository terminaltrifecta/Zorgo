import { Stack } from "expo-router";
import "../global.css";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import StoreMounter from "./components/StoreMounter";

WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {
	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<SafeAreaProvider>
				<StoreMounter />
				<Stack
					screenOptions={{
						headerShown: false,
						contentStyle: { flex: 1, backgroundColor: "#32323C" },
					}}
				/>
			</SafeAreaProvider>
		</GestureHandlerRootView>
	);
}
