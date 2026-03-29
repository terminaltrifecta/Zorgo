// /payment/_components/PartialCashPending.tsx

import { View, Text, Pressable } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import PaymentOptionButtons from "./PaymentOptionButtons";

export default function PartialCashPending(
    {
        setPageState,
        handleCardPayment,
        handleSplitPayment,
        cardIntentLoading,
        handlePayLater,
        stillOwed,
    }:
        {
            setPageState: any,
            handleCardPayment: () => void,
            handleSplitPayment: () => void,
            cardIntentLoading?: boolean,
            handlePayLater: () => void
            stillOwed: number,
        }
) {
    if (stillOwed <= 0) return
    return (
        <SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
            <View className="flex-1 justify-center items-center gap-6">
                <Text className="text-white text-2xl opacity-75">Partial Payment Received</Text>
                <Text className="text-white font-semibold" style={{ fontSize: 96 }}>
                    ${(stillOwed / 100).toFixed(2)}
                </Text>
                <Text className="text-white opacity-60">remaining</Text>
                <PaymentOptionButtons
                    handleCashPayment={() => setPageState("choose_cash_amount")}
                    handleProceedToPayment={handleCardPayment}
                    handleSplitPayment={handleSplitPayment}
                    cardIntentLoading={cardIntentLoading}
                    onPayLater={handlePayLater}
                />
            </View>
        </SafeAreaProvider>
    );
}