import { SafeAreaProvider } from "react-native-safe-area-context";
import { ActivityIndicator } from "react-native";
import { Text } from "react-native";
import PaymentCollection from "./PaymentCollection";

export default function CollectingPayment({
    cardClientSecret,
    orderId,
    totalWithTip,
    selectedTip,
    handleCancel,
    setCardClientSecret,
    setPageState,
    onSuccessfulPayment,
}:
    {
        cardClientSecret: string | null,
        orderId: number,
        totalWithTip: number,
        selectedTip: number,
        handleCancel: () => void,
        setCardClientSecret: (secret: string | null) => void,
        setPageState: any,
        onSuccessfulPayment?: () => void,
    }
) {

    if (!cardClientSecret) {
        return (
            <SafeAreaProvider
                className="flex-1 bg-primaryBg justify-center items-center gap-4"
                style={{ backgroundColor: "#32323C" }}
            >
                <ActivityIndicator color="white" size="large" />
                <Text className="text-white text-xl">Preparing card payment…</Text>
            </SafeAreaProvider>
        );
    }
    return (
        <PaymentCollection
            key="standard"
            orderId={orderId}
            totalAmount={totalWithTip}
            tipCents={selectedTip}
            clientSecret={cardClientSecret}
            onCancel={handleCancel}
            onComplete={() => {
                setCardClientSecret(null);
                if (onSuccessfulPayment) {
                    onSuccessfulPayment();
                } else {
                    setPageState("complete");
                }
            }}
        />
    );
}