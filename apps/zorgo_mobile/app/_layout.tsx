import "../global.css";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import "react-native-reanimated";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Mount } from "./components/Mount";
import { theme } from "../constants/theme";

WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {
    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <SafeAreaProvider>
                <View style={{ flex: 1, backgroundColor: theme.primaryBg }}>
                    <StatusBar style="light" />
                    <Stack
                        screenOptions={{
                            headerShown: false,
                            contentStyle: {
                                flex: 1,
                                backgroundColor: theme.primaryBg,
                            },
                        }}
                    />
                    <Mount />
                </View>
            </SafeAreaProvider>
        </GestureHandlerRootView>
    );
}
