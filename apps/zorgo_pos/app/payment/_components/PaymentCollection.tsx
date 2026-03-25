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
    onComplete?: () => void;
}

export default function PaymentCollection({
    orderId,
    totalAmount,
    onCancel,
    onComplete,
}: PaymentCollectionProps) {
    const router = useRouter();
    const terminal = useTerminal();
    const paymentStatus = useGetPaymentStatus();
    const setPaymentStatus = useSetPaymentStatus();
    const [isFocused, setIsFocused] = useState(false);
    const hasStartedPaymentRef = useRef(false);

    const isCollecting = StripeStore((state) => state.isCollecting);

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

    console.log(`[PaymentCollection] render — orderId=${orderId} totalAmount=${totalAmount} paymentStatus=${paymentStatus} isCollecting=${isCollecting} isFocused=${isFocused} hasStarted=${hasStartedPaymentRef.current} hasOnComplete=${!!onComplete}`);

    // Navigate based on payment result.
    // Guard with hasStartedPaymentRef so stale status from a previous split leg
    // (still in the store when this component mounts) never triggers navigation.
    // Guard with isCollecting so an in-flight collection can't be interrupted.
    useEffect(() => {
        console.log(`[PaymentCollection] navEffect fired — paymentStatus=${paymentStatus} isCollecting=${isCollecting} hasStarted=${hasStartedPaymentRef.current}`);

        if (!hasStartedPaymentRef.current) {
            console.log(`[PaymentCollection] navEffect — SKIPPED (hasStarted=false, collection not yet initiated by this mount)`);
            return;
        }
        if (isCollecting) {
            console.log(`[PaymentCollection] navEffect — SKIPPED (isCollecting=true, terminal mid-flight)`);
            return;
        }

        if (paymentStatus === "succeeded") {
            console.log(`[PaymentCollection] navEffect — status=succeeded, calling ${onComplete ? "onComplete()" : "router.replace(/payment/success)"}`);
            if (onComplete) {
                onComplete();
            } else {
                router.replace("/payment/success");
            }
        } else if (
            paymentStatus === "failed" ||
            paymentStatus === "requiresAction"
        ) {
            console.log(`[PaymentCollection] navEffect — status=${paymentStatus}, navigating to /payment/failure`);
            router.replace("/payment/failure");
        } else {
            console.log(`[PaymentCollection] navEffect — status=${paymentStatus}, no navigation action`);
        }
    }, [paymentStatus, isCollecting]);

    // Reset payment status when entering the payment page to clear any stale state
    useFocusEffect(
        useCallback(() => {
            const storeState = StripeStore.getState();
            console.log(`[PaymentCollection] useFocusEffect FOCUS — orderId=${orderId} storeIsCollecting=${storeState.isCollecting} storePaymentStatus=${storeState.paymentStatus}`);

            setIsFocused(true);
            hasStartedPaymentRef.current = false;

            // CRITICAL: never clear status while a payment attempt is in-flight
            if (!storeState.isCollecting) {
                console.log(`[PaymentCollection] useFocusEffect — clearing paymentStatus (was: ${storeState.paymentStatus})`);
                setPaymentStatus(null);
            } else {
                console.log(`[PaymentCollection] useFocusEffect — NOT clearing paymentStatus, isCollecting=true`);
            }

            return () => {
                console.log(`[PaymentCollection] useFocusEffect BLUR — orderId=${orderId} hasStarted=${hasStartedPaymentRef.current}`);
                setIsFocused(false);
                hasStartedPaymentRef.current = false;
            };
        }, []),
    );

    useEffect(() => {
        console.log(`[PaymentCollection] mount effect — clearing paymentStatus on mount, orderId=${orderId}`);
        setPaymentStatus(null);
    }, []);

    // calls the collect payment function when payment screen opens
    useEffect(() => {
        console.log(`[PaymentCollection] collectEffect fired — isFocused=${isFocused} terminal=${!!terminal} simulated=${simulated} simulatedCard=${simulatedCard} hasStarted=${hasStartedPaymentRef.current}`);

        if (!isFocused) {
            console.log(`[PaymentCollection] collectEffect — SKIPPED (not focused)`);
            return;
        }
        if (!terminal) {
            console.log(`[PaymentCollection] collectEffect — SKIPPED (no terminal)`);
            return;
        }
        if (simulated && !simulatedCard) {
            console.log(`[PaymentCollection] collectEffect — SKIPPED (simulated mode, waiting for simulatedCard)`);
            return;
        }
        if (hasStartedPaymentRef.current) {
            console.log(`[PaymentCollection] collectEffect — SKIPPED (already started)`);
            return;
        }

        console.log(`[PaymentCollection] collectEffect — STARTING collectPaymentForOrder orderId=${orderId} totalAmount=${totalAmount}`);
        hasStartedPaymentRef.current = true;
        StripeStore.getState().collectPaymentForOrder(terminal, orderId, undefined);

        if (simulated) {
            console.log(`[PaymentCollection] collectEffect — simulated mode, clearing simulatedCard`);
            setSimulatedCard(undefined);
        }
    }, [isFocused, terminal, simulated, simulatedCard]);

    return (
        <SafeAreaProvider
            className="flex-1 bg-primaryBg p-[30px]"
            style={{ backgroundColor: "#32323C" }}
        >
            <BackButton onPress={isCollecting ? () => {
                console.log(`[PaymentCollection] BackButton pressed — BLOCKED (isCollecting=true)`);
            } : () => {
                console.log(`[PaymentCollection] BackButton pressed — calling onCancel`);
                onCancel();
            }} />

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
                            console.log(`[PaymentCollection] Simulate Success pressed — orderId=${orderId}`);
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
                                console.log(`[PaymentCollection] Simulate Fail pressed — orderId=${orderId}`);
                                await simulatePayment("fail", terminal!);
                            }}
                            className="absolute left-12 bottom-8 w-24 h-16 rounded-[15px] bg-red-400"
                        >
                            <Text className="font-bold text-white text-center align-middle h-full">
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
