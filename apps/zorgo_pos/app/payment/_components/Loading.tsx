import { SafeAreaProvider } from "react-native-safe-area-context";
import { ActivityIndicator } from "react-native";
import { Text } from "react-native";

export default function Loading() {

    return (
        <SafeAreaProvider
            className="flex-1 bg-primaryBg justify-center items-center gap-4"
        >
            <ActivityIndicator color="white" size="large" />
            <Text className="text-white text-xl">Loading order…</Text>
        </SafeAreaProvider>
    );
}