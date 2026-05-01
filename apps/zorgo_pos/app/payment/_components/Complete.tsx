import { View, Text, Pressable } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import useCartStore from "@zorgo/universal/store/CartStore";
import { router } from "expo-router";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { addToPrintQueue } from "@zorgo/native/store/PrinterStore";
import { Order } from "@zorgo/universal";

export default function Complete({ currentOrder }: { currentOrder: Order }) {

    return (
        <SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
            <View className="flex-1 justify-center items-center gap-6">
                <Text className="text-white font-semibold" style={{ fontSize: 64 }}>
                    ✓
                </Text>
                <Text className="text-white text-3xl font-semibold">Payment Complete</Text>
                <View className="flex-row gap-4">
                    <AnimatedButton
                        className="w-[120px] rounded-xl py-6 border-2 items-center justify-center bg-lighterBg border-primary"
                        onPress={() => {
                            useCartStore.getState().resetOrder();
                            router.replace("/menu");
                        }}
                    >
                        <Text className="text-white text-xl font-semibold">New Order</Text>
                    </AnimatedButton>

                    <AnimatedButton
                        className="w-[140px] rounded-xl py-6 border-2 items-center justify-center bg-lighterBg border-primary"
                        onPress={() => {
                            addToPrintQueue(currentOrder, true, { receiptType: "customer" })
                        }}
                    >
                        <Text className="text-white text-xl font-semibold">Print receipt</Text>
                    </AnimatedButton>

                    <AnimatedButton
                        className="w-[160px] rounded-xl py-6 border-2 items-center justify-center bg-lighterBg border-primary"
                        onPress={() => {
                            addToPrintQueue(currentOrder, true, { receiptType: "merchant" })
                        }}
                    >
                        <Text className="text-white text-xl font-semibold">Merchant copy</Text>
                    </AnimatedButton>
                </View>
            </View>
        </SafeAreaProvider>
    );
}