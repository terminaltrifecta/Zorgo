//payment/index.ts for the pos

import "../../global.css";
import {
    Text,
    TouchableOpacity,
    View,
    Image,
    Pressable,
    TextInput,
} from "react-native";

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
import { PrinterStore } from "@zorgo/native/store";
import usePrintStore from "@zorgo/native/store/PrinterStore";
import { addToPrintQueue } from "@zorgo/native/store/PrinterStore";
import { API_BASE_URL } from "@zorgo/universal/constants";
import { supabase } from "@zorgo/native/utils/supabase";
import { SessionStore as useSessionStore } from "@zorgo/native/store";
import useCashStore from "@zorgo/native/store/CashStore";

if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

type PaymentState =
    | "awaiting_action"
    | "choose_cash_amount"
    | "tip_selection"
    | "collecting_payment"
    | "cash_payment"
    | "complete";
// tip selection should only be available right before the card payment pipeline

// how much is the customer paying
function CashPaymentButtons({
    total,
    onAmountSelected,
}: {
    total: number;
    onAmountSelected: (amount: number) => void;
}) {
    const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
    const [customInput, setCustomInput] = useState("");
    const primaryColor =
        useBrandingStore((state) => state.branding?.primary_color) ?? "#9943E9";
    const primaryText =
        useBrandingStore((state) => state.branding?.primary_text) ?? "#000000";

    const bills = [100, 500, 1000, 2000, 5000, 10000];
    const roundings = [20, 50];
    const options = new Set<number>();
    options.add(total);
    for (const r of roundings) {
        const rounded = Math.ceil(total / r) * r;
        if (rounded !== total) options.add(rounded);
    }
    for (const bill of bills) {
        options.add(Math.ceil(total / bill) * bill);
    }
    const cashOptions = Array.from(options)
        .sort((a, b) => a - b)
        .slice(0, 5);

    const customCents = Math.round(parseFloat(customInput) * 100);
    const customValid = !isNaN(customCents) && customCents >= total;

    // When custom input changes, deselect preset amounts
    const handleCustomChange = (val: string) => {
        setCustomInput(val);
        setSelectedAmount(null);
    };

    const handlePresetPress = (amount: number) => {
        setSelectedAmount(amount);
        setCustomInput(""); // clear custom when preset picked
    };

    const effectiveAmount = customValid ? customCents : selectedAmount;

    return (
        <SafeAreaProvider
            className="flex-1 p-8"
            style={{ backgroundColor: "#32323C" }}
        >
            <Text className="text-white text-center text-2xl opacity-75 mb-4">
                Choose an amount.
            </Text>

            <View className="flex-row flex-wrap justify-center gap-3 w-3/4 mx-auto">
                {cashOptions.map((amount) => {
                    const isSelected =
                        selectedAmount === amount && !customValid;
                    return (
                        <Pressable
                            key={amount}
                            onPress={() => handlePresetPress(amount)}
                            className="flex-1 rounded-xl py-8 border-2 border-faintWhite items-center justify-center bg-lighterBg"
                            style={{
                                elevation: 10,
                                ...(isSelected
                                    ? {
                                          borderColor: primaryColor,
                                          backgroundColor: primaryColor,
                                      }
                                    : {}),
                            }}
                        >
                            <Text
                                className="text-3xl font-semibold"
                                style={{
                                    color: isSelected ? primaryText : "white",
                                }}
                            >
                                {`$${(amount / 100).toFixed(2)}`}
                            </Text>
                        </Pressable>
                    );
                })}

                {/* Custom — input lives inside the button */}
                <Pressable
                    className="flex-1 rounded-xl py-6 border-2 border-faintWhite items-center justify-center bg-lighterBg"
                    style={{
                        elevation: 10,
                        ...(customValid
                            ? {
                                  borderColor: primaryColor,
                                  backgroundColor: primaryColor,
                              }
                            : {}),
                    }}
                >
                    <Text
                        className="text-base opacity-60 mb-1"
                        style={{ color: customValid ? primaryText : "white" }}
                    >
                        Custom
                    </Text>
                    <TextInput
                        className="text-3xl font-semibold text-center w-full px-2"
                        style={{ color: customValid ? primaryText : "white" }}
                        keyboardType="decimal-pad"
                        placeholder="0.00"
                        placeholderTextColor="#ffffff55"
                        value={customInput}
                        onChangeText={handleCustomChange}
                    />
                </Pressable>
            </View>

            {effectiveAmount !== null && (
                <View className="mt-6 items-center">
                    <Pressable
                        onPress={() => onAmountSelected(effectiveAmount)}
                        className="rounded-xl px-12 py-4"
                        style={{ backgroundColor: primaryColor }}
                    >
                        <Text
                            className="text-xl font-semibold"
                            style={{ color: primaryText }}
                        >
                            Confirm ${(effectiveAmount / 100).toFixed(2)}
                        </Text>
                    </Pressable>
                </View>
            )}
        </SafeAreaProvider>
    );
}
// cash or card for you sir
function PaymentOptionButtons({
    handleCashPayment,
    handleProceedToPayment,
}: {
    handleCashPayment: any;
    handleProceedToPayment: () => void;
}) {
    const primaryColor =
        useBrandingStore((state) => state.branding?.primary_color) ?? "#9943E9";
    const primaryText =
        useBrandingStore((state) => state.branding?.primary_text) ?? "#000000";

    return (
        <>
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

            <Pressable
                className="rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
                onPress={handleProceedToPayment}
                style={{ elevation: 10, backgroundColor: primaryColor }}
            >
                <CreditCardSolid color={primaryText} width={30} height={30} />
                <Text
                    className="text-xl font-semibold"
                    style={{ color: primaryText }}
                >
                    Pay with Card
                </Text>
            </Pressable>
        </>
    );
}

export default function Payment() {
    const branding = useBrandingStore((state) => state.branding);
    const router = useRouter();
    const params = useLocalSearchParams<{ orderId?: string }>();

    // Get order ID from URL params only
    const orderId = params.orderId ? parseInt(params.orderId) : undefined;

    // Get tip from CartStore (can be set before navigating here)
    const selectedTip = useCartStore((state) => state.selectedTip) || 0;
    const [cashPaid, setCashPaid] = useState<number | null>(null);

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

    // Payment flow state
    const [pageState, setPageState] = useState<PaymentState>("awaiting_action");

    // Handle navigation back
    const handleCancel = () => {
        if (pageState === "collecting_payment") {
            setPageState("tip_selection");
        } else {
            router.back();
        }
    };

    // Handle proceed to card payment
    const handleCardPayment = () => {
        if (!orderId) {
            console.error("No order ID available");
            return;
        }
        setPageState("collecting_payment");
    };

    // Handle cash payment
    const handleCashPayment = async (amountPaid: number) => {
        setCashPaid(amountPaid);
        setPageState("cash_payment");
        PrinterStore.getState().openRegister();

        try {
            const headers = await useSessionStore.getState().getAuthHeaders();

            const res = await fetch(`${API_BASE_URL}/cash-charge`, {
                method: "POST",
                headers,
                body: JSON.stringify({
                    orderId,
                    amount: Math.min(amountPaid, subtotal),
                    sessionId: useCashStore.getState().activeSessionId,
                }),
            });

            const data = await res.json();
            console.log("endpoint response data:", data);

            if (!res.ok) {
                throw new Error("Failed to charge cash");
            }

            // Notify the cash drawer store so the session totals stay current
            const chargeAmount = Math.min(amountPaid, subtotal);
            const chargeTax = Math.floor(chargeAmount * 0.06);
            useCashStore.getState().appendCharge({
                id: data.chargeId,
                order_id: orderId,
                total: chargeAmount + chargeTax,
                subtotal: chargeAmount,
                tax: chargeTax,
                tip: 0,
                discount: 0,
                service_fee: 0,
                charge_status: 1,
                payment_method: "cash",
                created_at: new Date(),
            });
        } catch (error) {
            console.error("Failed to charge cash:", error);
        }
    };

    // If no order ID is available, show an error
    if (!orderId) {
        return (
            <SafeAreaProvider className="flex-1 bg-white justify-center items-center">
                <Text className="text-xl text-[rgb(75,75,100)] text-center mb-4">
                    No order found.
                </Text>
                <TouchableOpacity
                    className="p-4 px-8 rounded-[18px]"
                    style={{
                        backgroundColor: branding?.primary_color ?? "#9943E9",
                    }}
                    onPress={() => router.back()}
                >
                    <Text
                        className="font-semibold text-lg"
                        style={{ color: branding?.primary_text ?? "#000000" }}
                    >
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
    if (pageState === "cash_payment" && cashPaid !== null) {
        const change = cashPaid - totalWithTax;
        const primaryColor = branding?.primary_color ?? "#9943E9";
        const primaryText = branding?.primary_text ?? "#000000";
        return (
            <SafeAreaProvider
                className="flex-1 p-8"
                style={{ backgroundColor: "#32323C" }}
            >
                <BackButton onPress={() => setPageState("awaiting_action")} />
                <View className="flex-1 justify-center items-center gap-6">
                    <Text className="text-white text-2xl opacity-75">
                        Change Due
                    </Text>
                    <Text
                        className="text-white font-semibold"
                        style={{ fontSize: 128 }}
                    >
                        ${(change / 100).toFixed(2)}
                    </Text>
                    <View className="flex-row gap-8">
                        <Pressable
                            className="rounded-xl px-12 py-4"
                            style={{ backgroundColor: primaryColor }}
                            onPress={() => {
                                // finalize — reset cart, go home, etc.
                                useCartStore.getState().resetOrder();
                                router.push("/menu");
                            }}
                        >
                            <Text
                                className="text-xl font-semibold"
                                style={{ color: primaryText }}
                            >
                                Done
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </SafeAreaProvider>
        );
    }

    // ui
    return (
        <SafeAreaProvider
            className="flex-1 p-8"
            style={{ backgroundColor: "#32323C" }}
        >
            <BackButton onPress={handleCancel} />

            <View className=" gap-4 flex-1 justify-end">
                {/* Display the total */}
                <Text className="text-[128px]  font-semibold text-white text-center">
                    ${(totalWithTax / 100).toFixed(2)}
                </Text>

                {/*}
                 */}
            </View>
            {/* Footer */}
            <View className="flex-row gap-4 p-4 items-start border-faintWhite justify-center flex-1 ">
                {pageState === "awaiting_action" && (
                    <PaymentOptionButtons
                        handleCashPayment={() =>
                            setPageState("choose_cash_amount")
                        }
                        handleProceedToPayment={handleCardPayment}
                    />
                )}
                {pageState === "choose_cash_amount" && (
                    <CashPaymentButtons
                        total={totalWithTax}
                        onAmountSelected={handleCashPayment}
                    />
                )}
            </View>
        </SafeAreaProvider>
    );
}
