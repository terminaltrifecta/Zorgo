//payment/index.ts for the pos

import "../../global.css";
import { Text, TouchableOpacity, View, Image, Pressable } from "react-native";

import { useState, useMemo } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import useCartStore from "@zorgo/universal/store/CartStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { calculateOrderTotal } from "@zorgo/universal/utils/priceUtils";
import TipSelection from "./_components/TipSelection";
import PaymentCollection from "./_components/PaymentCollection";
import { NavArrowLeft, CreditCardSolid, CashSolid } from "iconoir-react-native";
import useBrandingStore from "@zorgo/universal/store/BrandingStore";
import BackButton from "../components/BackButton";

if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

type PaymentState = "tip_selection" | "collecting_payment";

function cashPaymentOptions(total: number): number[] {
    const bills = [100, 500, 1000, 2000, 5000, 10000]; // cents
    const roundings = [20, 50]; // round up to nearest 20¢, 50¢
    const options = new Set<number>();

    options.add(total); // exact change

    for (const r of roundings) {
        const rounded = Math.ceil(total / r) * r;
        if (rounded !== total) options.add(rounded);
    }

    for (const bill of bills) {
        const multiple = Math.ceil(total / bill) * bill;
        options.add(multiple);
    }

    return Array.from(options).sort((a, b) => a - b);
}

export default function Payment() {
    const branding = useBrandingStore((state) => state.branding);
    const router = useRouter();
    const params = useLocalSearchParams<{ orderId?: string }>();

    // Get order ID from URL params only
    const orderId = params.orderId ? parseInt(params.orderId) : undefined;

    // Get tip from CartStore (can be set before navigating here)
    const selectedTip = useCartStore((state) => state.selectedTip) || 0;

    console.log(
        "current cart",
        JSON.stringify(useCartStore().workingOrder),
        null,
        2,
    );

    // For POS, we need to get the order from OrderStore since the cart was reset
    const orders = useOrderStore((state) => state.orders);
    const order = orderId
        ? orders.find((o) => o.order_id === orderId)
        : undefined;

    // Calculate totals from the order
    const subtotal = useMemo(() => {
        if (order) {
            return calculateOrderTotal(order);
        }
        return 0;
    }, [order]);
    const taxRate = 0.06; // 6% tax
    const tax = Math.round(subtotal * taxRate);
    const totalWithTax = subtotal + tax;
    const totalWithTip = totalWithTax + selectedTip;
    const cashOptions = cashPaymentOptions(totalWithTax).slice(0, 5);

    // Payment flow state
    const [pageState, setPageState] = useState<PaymentState>("tip_selection");

    // Handle navigation back
    const handleCancel = () => {
        if (pageState === "collecting_payment") {
            setPageState("tip_selection");
        } else {
            router.back();
        }
    };

    // Handle proceed to card payment
    const handleProceedToPayment = () => {
        if (!orderId) {
            console.error("No order ID available");
            return;
        }
        setPageState("collecting_payment");
    };

    // Handle cash payment
    const handleCashPayment = () => {
        // For cash payments, just reset the cart and go back to orders
        useCartStore.getState().resetOrder();
        router.push("/");
    };

    // If no order ID is available, show an error
    if (!orderId) {
        return (
            <SafeAreaProvider className="flex-1 bg-white justify-center items-center">
                <Text className="text-xl text-[rgb(75,75,100)] text-center mb-4">
                    No order found.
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

    // Collecting payment state - show the card reader UI
    if (pageState === "collecting_payment") {
        return (
            <PaymentCollection
                orderId={orderId}
                totalAmount={totalWithTip}
                onCancel={handleCancel}
            />
        );
    }

    // ui
    return (
        <SafeAreaProvider
            className="flex-1 p-8"
            style={{ backgroundColor: "#32323C" }}
        >
            <BackButton onPress={handleCancel} />

            <View className="justify-center flex-1 gap-4">
                {/* Display the total */}
                <Text className="text-[128px]  font-semibold text-white text-center">
                    ${(totalWithTax / 100).toFixed(2)}
                </Text>

                {/*}
                <Text className="text-white text-center text-2xl opacity-75">
                    Choose an amount.
                </Text>
                <View className="flex-row flex-wrap justify-center gap-3 w-3/4 mx-auto">
                    {cashOptions.map((amount) => (
                        <Pressable
                            key={amount}
                            className="flex-1 bg-lighterBg rounded-xl py-8 border-2 border-faintWhite items-center justify-center"
                            style={{ elevation: 10 }}
                        >
                            <Text className="text-3xl font-semibold text-white">
                                {`$${(amount / 100).toFixed(2)}`}
                            </Text>
                        </Pressable>
                    ))}
                </View>*/}

                <TipSelection subtotal={subtotal} />
            </View>
            {/* Footer */}
            <View className="bg-darkerBg flex-row gap-4 p-4 items-center border-t border-faintWhite justify-end">
                {/* pay with cash */}
                <Pressable
                    className="bg-primaryBg rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
                    onPress={handleCashPayment}
                    style={{ elevation: 10 }}
                >
                    <CashSolid color="white" width={30} height={30} />
                    <Text className="text-white text-xl font-semibold">
                        Pay with Cash
                    </Text>
                </Pressable>

                {/* pay with card */}
                <Pressable
                    className="bg-primary rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
                    onPress={handleProceedToPayment}
                    style={{ elevation: 10 }}
                >
                    <CreditCardSolid color="white" width={30} height={30} />
                    <Text className="text-primaryText text-xl font-semibold">
                        Pay with Card
                    </Text>
                </Pressable>
            </View>
        </SafeAreaProvider>
    );
}
