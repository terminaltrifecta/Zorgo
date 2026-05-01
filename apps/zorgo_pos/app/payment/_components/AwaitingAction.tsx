import { KeyboardAvoidingView, Platform } from "react-native";
import BackButton from "../../components/BackButton";
import { View } from "react-native";
import PaymentOptionButtons from "./PaymentOptionButtons";
import { Text } from "react-native";
import CashPaymentButtons from "./CashPaymentButtons";

export default function AwaitingAction({ handleCancel,
    totalWithTax,
    handleCashAmountPicker,
    handleCardAmountPicker,
    handleAmountSelected,
    selectedPaymentMethod,
    cardIntentLoading,
    handlePayLater,
    onPrintBill,
    pageState,
    stillOwed
}: {
    handleCancel: () => void;
    totalWithTax: number;
    handleCashAmountPicker: () => void;
    handleCardAmountPicker: () => void;
    handleAmountSelected: (amountCents: number) => void;
    selectedPaymentMethod: "cash" | "card" | null;
    cardIntentLoading: boolean;
    handlePayLater: () => void;
    onPrintBill: () => void;
    pageState: string;
    stillOwed: number;
}) {

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            className="flex-1 p-8"
            style={{ backgroundColor: "#32323C" }}
        >
            <BackButton onPress={handleCancel} />

            <View className="gap-2 flex-1 justify-end items-center px-2">
                <Text className="text-[128px] font-semibold text-white text-center">
                    ${(totalWithTax / 100).toFixed(2)}
                </Text>
            </View>

            <View className="flex-row gap-4 p-4 items-start border-faintWhite justify-center flex-1">
                {pageState === "awaiting_action" && (
                    <PaymentOptionButtons
                        handleCashPayment={handleCashAmountPicker}
                        handleProceedToPayment={handleCardAmountPicker}
                        cardIntentLoading={cardIntentLoading}
                        onPayLater={handlePayLater}
                        onPrintBill={onPrintBill}
                    />
                )}
                {pageState === "choose_amount" && selectedPaymentMethod && (
                    <CashPaymentButtons
                        total={stillOwed > 0 ? stillOwed : totalWithTax}
                        onAmountSelected={handleAmountSelected}
                        presetMode={selectedPaymentMethod}
                    />
                )}
            </View>
        </KeyboardAvoidingView>
    );
}