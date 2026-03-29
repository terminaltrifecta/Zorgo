import { View, Text, Pressable } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import useCartStore from "@zorgo/universal/store/CartStore";
import { router } from "expo-router";

export default function Complete() {

    return (
        <SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
            <View className="flex-1 justify-center items-center gap-6">
                <Text className="text-white font-semibold" style={{ fontSize: 64 }}>
                    ✓
                </Text>
                <Text className="text-white text-3xl font-semibold">Payment Complete</Text>
                <Pressable
                    className="bg-primary rounded-xl px-12 py-4 mt-4"
                    onPress={() => {
                        useCartStore.getState().resetOrder();
                        router.replace("/menu");
                    }}
                >
                    <Text className="text-white text-xl font-semibold">New Order</Text>
                </Pressable>
            </View>
        </SafeAreaProvider>
    );
}