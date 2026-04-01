import { Pressable, Text } from "react-native";
import { CashSolid, CreditCardSolid, Clock } from "iconoir-react-native";
import { ActivityIndicator } from "react-native";

export default function PaymentOptionButtons({
    handleCashPayment,
    handleProceedToPayment,
    handleSplitPayment,
    cardIntentLoading,
    onPayLater,
}: {
    handleCashPayment: any;
    handleProceedToPayment: () => void;
    handleSplitPayment: () => void;
    cardIntentLoading?: boolean;
    onPayLater: () => void;
}) {
    return (
        <>
            <PaymentOptionButton text="Pay with Cash" onPress={handleCashPayment} icon={<CashSolid color="white" width={30} height={30} />} />
            <PaymentOptionButton text="Pay with Card" onPress={handleProceedToPayment} icon={cardIntentLoading ? <ActivityIndicator color="white" size="small" /> : <CreditCardSolid color="white" width={30} height={30} />} />
            <PaymentOptionButton text="Pay later" onPress={onPayLater} icon={<Clock color="white" width={30} height={30} />} />

        </>
    );
}

function PaymentOptionButton({ text, onPress, icon }: { text: string, onPress: () => void, icon: React.ReactNode }) {
    return (
        <Pressable
            className="bg-primaryBg rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
            onPress={onPress}
            style={{ elevation: 10 }}
        >
            {icon}
            <Text className="text-white text-xl font-semibold">
                {text}
            </Text>
        </Pressable>
    )
}