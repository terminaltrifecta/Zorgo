// /payment/_components/PaymentCollection.tsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    View,
    Text,
    Image,
    TouchableOpacity,
    Pressable,
    StyleSheet,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { useTerminal } from "@zorgo/native/utils/stripeContext";
import StripeStore, {
    useGetPaymentStatus,
    useSetPaymentStatus,
} from "@zorgo/native/store/StripeStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";

import { SafeAreaView } from "react-native-safe-area-context";

import CartStore from "@zorgo/universal/store/CartStore";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { NavArrowLeft } from "iconoir-react-native";
import BackButton from "../../components/BackButton";

interface PaymentCollectionProps {
    orderId: number;
    totalAmount: number; // in cents, including tax and tip
    onCancel: () => void;
}

export default function PaymentCollection({
    orderId,
    totalAmount,
    onCancel,
}: PaymentCollectionProps) {
    const router = useRouter();
    const terminal = useTerminal();
    const paymentStatus = useGetPaymentStatus();
    const setPaymentStatus = useSetPaymentStatus();
    const logLevel = StripeStore((state) => state.logLevel);
    const [isFocused, setIsFocused] = useState(false);
    const hasStartedPaymentRef = useRef(false);

    const simulated = StripeStore((state) => state.simulated);
    const simulatedCard = StripeStore((state) => state.simulatedCard);
    const setSimulatedCard = StripeStore((state) => state.setSimulatedCard);
    const collectPayment = StripeStore((state) => state.collectPayment);
    const simulatePayment = StripeStore((state) => state.simulatePayment);

    const cartItems = CartStore((state) => state.workingOrder.items);
    const total = useMemo(() => {
        return cartItems.reduce(
            (total, item) => total + calculateItemPrice(item),
            0,
        );
    }, [cartItems]);

    // Navigate based on payment result
    // Note: We don't reset paymentStatus here - the destination pages handle that
    useEffect(() => {
        if (paymentStatus === "succeeded") {
            // Payment success page already resets the order; doing it here can race with
            // any other in-flight payment attempt and cause "Order must contain items".
            router.replace("/payment/success");
        } else if (
            paymentStatus === "failed" ||
            paymentStatus === "requiresAction"
        ) {
            router.replace("/payment/failure");
        }
    }, [paymentStatus]);

    // Reset payment status when entering the payment page to clear any stale state
    // useFocusEffect runs every time the screen comes into focus, not just on mount
    useFocusEffect(
        useCallback(() => {
            setIsFocused(true);
            hasStartedPaymentRef.current = false;

            // CRITICAL: never clear status while a payment attempt is in-flight
            if (StripeStore.getState().paymentStatus !== "processing") {
                setPaymentStatus(null);
            }

            return () => {
                setIsFocused(false);
                hasStartedPaymentRef.current = false;
            };
        }, []),
    );

    // calls the collect payment function when payment screen opens
    useEffect(() => {
        // Only allow automatic payment start while this screen is focused.
        // NOTE: useEffect can run before useFocusEffect; using state makes this reliable.
        if (!isFocused) {
            return;
        }

        if (!terminal) {
            logLevel <= 3 && console.log("Terminal not found");
            return;
        }

        if (simulated && !simulatedCard) {
            logLevel <= 3 && console.log("Simulated card not found");
            return;
        }

        // Only start once per focus session.
        if (hasStartedPaymentRef.current) {
            return;
        }

        hasStartedPaymentRef.current = true;

        logLevel <= 1 && console.log("Collecting payment");
        collectPayment(terminal);

        if (simulated) {
            logLevel <= 1 && console.log("Resetting simulated card");
            setSimulatedCard(undefined);
        }
    }, [isFocused, terminal, simulated, simulatedCard]);

    return (
        <SafeAreaProvider
            className="flex-1 bg-primaryBg p-[30px]"
            style={{ backgroundColor: "#32323C" }}
        >
            <BackButton onPress={onCancel} />

            <View className="flex-1 justify-center gap-16">
                <Image
                    className="mx-auto"
                    style={{ width: 150, height: 150 }}
                    source={require("../assets/contactless.png")}
                    height={150}
                    width={150}
                />
                <View className="gap-4">
                    <Text className="text-8xl font-semibold text-white text-center">
                        ${(totalAmount / 100).toFixed(2)}
                    </Text>
                    <Text className="text-3xl text-white text-center opacity-75">
                        Swipe, tap, or insert
                    </Text>
                </View>
            </View>

            {/* Simulation controls for development */}
            {simulated && (
                <View className="flex-row mx-auto mt-2.5 absolute bottom-8 left-0 right-0 justify-center gap-4">
                    <Pressable
                        className="p-4 bg-green-400 rounded-[15px]"
                        onPress={async () => {
                            await simulatePayment("success", terminal!);
                        }}
                    >
                        <Text className="text-white font-bold text-center">
                            Simulate Success
                        </Text>
                    </Pressable>
                    {simulated && (
                        <Pressable
                            onPress={async () => {
                                await simulatePayment("fail", terminal!);
                            }}
                            className="absolute left-12 bottom-8  w-24 h-16 rounded-[15px] bg-red-400"
                        >
                            <Text className="font-bold  text-white text-center align-middle h-full">
                                Fail
                            </Text>
                        </Pressable>
                    )}
                </View>
            )}
        </SafeAreaProvider>
    );
}

const styles = StyleSheet.create({
    shadow: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
        elevation: 10,
    },
});
