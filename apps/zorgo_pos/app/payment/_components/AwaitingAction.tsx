import { KeyboardAvoidingView } from "react-native";
import BackButton from "../../components/BackButton";
import { View } from "react-native";
import PaymentOptionButtons from "./PaymentOptionButtons";
import { Text } from "react-native";
import CashPaymentButtons from "./CashPaymentButtons";

export default function AwaitingAction({ handleCancel,
    totalWithTax,
    handleCashPayment,
    handleCardAmountPicker,
    handleCardAmountSelected,
    handleSplitPayment,
    cardIntentLoading,
    handlePayLater,
    setPageState,
    pageState,
    stillOwed
}: {
    handleCancel: () => void;
    totalWithTax: number;
    handleCashPayment: any;
    handleCardAmountPicker: () => void;
    handleCardAmountSelected: (amountCents: number) => void;
    handleSplitPayment: () => void;
    cardIntentLoading: boolean;
    handlePayLater: () => void;
    setPageState: any;
    pageState: string;
    stillOwed: number;
}) {

    return (
        <KeyboardAvoidingView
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
                        handleCashPayment={() => setPageState("choose_cash_amount")}
                        handleProceedToPayment={handleCardAmountPicker}
                        handleSplitPayment={handleSplitPayment}
                        cardIntentLoading={cardIntentLoading}
                        onPayLater={handlePayLater}
                    />
                )}
                {pageState === "choose_cash_amount" && (
                    <CashPaymentButtons total={stillOwed > 0 ? stillOwed : totalWithTax} onAmountSelected={handleCashPayment} />
                )}
                {pageState === "choose_card_amount" && (
                    <CashPaymentButtons
                        total={stillOwed > 0 ? stillOwed : totalWithTax}
                        onAmountSelected={handleCardAmountSelected}
                        presetMode="card"
                    />
                )}
            </View>
        </KeyboardAvoidingView>
    );
}