import { Pressable, Text, View } from "react-native";
import { CashSolid, CreditCardSolid, Phone, Printer, Clock } from "iconoir-react-native";
import { ActivityIndicator } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

export default function PaymentOptionButtons({
    handleCashPayment,
    handleProceedToPayment,
    cardIntentLoading,
    onPayLater,
    onPrintBill,
}: {
    handleCashPayment: any;
    handleProceedToPayment: () => void;
    cardIntentLoading?: boolean;
    onPayLater: () => void;
    onPrintBill: () => void;
}) {
    return (
        <>
            <PaymentOptionButton text="Pay with Cash" onPress={handleCashPayment} icon={<CashSolid color="white" width={30} height={30} />} />
            <PaymentOptionButton text="Pay with Card" onPress={handleProceedToPayment} icon={cardIntentLoading ? <ActivityIndicator color="white" size="small" /> : <CreditCardSolid color="white" width={30} height={30} />} />
            <PaymentOptionButton
                text="Print Bill"
                onPress={onPrintBill}
                icon={<Printer color="white" width={30} height={30} />}
            />
            <PaymentOptionButton
                text="Pay Later"
                onPress={onPayLater}
                icon={<Clock color="white" width={30} height={30} />}
            />

        </>
    );
}

function PaymentOptionButton({
    text,
    helperText,
    onPress,
    icon,
}: {
    text: string;
    helperText?: string;
    onPress: () => void;
    icon: React.ReactNode;
}) {
    return (
        <AnimatedButton
            className="bg-primaryBg rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-3"
            onPress={onPress}
            style={{ elevation: 10 }}
        >
            {icon}
            <View className="shrink">
                <Text className="text-white text-xl font-semibold">
                    {text}
                </Text>
                {helperText ? (
                    <Text className="text-white text-sm opacity-60">
                        {helperText}
                    </Text>
                ) : null}
            </View>
        </AnimatedButton>
    )
}
