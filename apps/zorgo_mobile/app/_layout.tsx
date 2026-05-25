import "../global.css";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import "react-native-reanimated";
import { Mount } from "./components/Mount";

WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {
    return (
        <>
            <Stack screenOptions={{ headerShown: false }} />
            <StatusBar style="auto" />
            <Mount />
        </>
    );
}
