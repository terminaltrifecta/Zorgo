import { SafeAreaProvider } from "react-native-safe-area-context";
import { Text, TouchableOpacity } from "react-native";
import { router } from "expo-router";

export default function NoOrder() {

    return (
        <SafeAreaProvider className="flex-1 bg-white justify-center items-center px-6">
            <Text className="text-xl text-[rgb(75,75,100)] text-center mb-4">
                We couldn&apos;t load this order. It may be outside the current
                sync range or unavailable.
            </Text>
            <TouchableOpacity
                className="bg-primary p-4 px-8 rounded-[18px]"
                onPress={() => router.back()}
            >
                <Text className="text-primaryText font-semibold text-lg">
                    Go Back
                </Text>
            </TouchableOpacity>
        </SafeAreaProvider>
    );
}