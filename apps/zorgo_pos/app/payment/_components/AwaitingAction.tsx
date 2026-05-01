import BackButton from "../../components/BackButton";
import { View } from "react-native";
import PaymentOptionButtons from "./PaymentOptionButtons";
import { Text } from "react-native";
import CashPaymentButtons from "./CashPaymentButtons";
import { KeyboardAwareScreen } from "../../components/EmployeeInputComponents";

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

        <View className=" bg-primaryBg h-full pt-40">
            <BackButton onPress={handleCancel} />

            <KeyboardAwareScreen
                spaceHeight={98}
                centerWhenKeyboardHidden={false}
                keyboardPaddingBottom={32}
                restingPaddingBottom={48}
                applyKeyboardInset={false}
            >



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
            </KeyboardAwareScreen>
        </View>
    );
}