import { KeyboardAvoidingView, Pressable, View, Text } from "react-native";
import BackButton from "../../components/BackButton";

export default function CashPayment({ cashPaid, totalWithTax, setPageState }:
    {
        cashPaid: number | null,
        totalWithTax: number,
        setPageState: any
    }
) {
    if (!cashPaid) return
    const change = cashPaid - totalWithTax;
    return (
        <KeyboardAvoidingView className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
            <BackButton onPress={() => setPageState("awaiting_action")} />
            <View className="flex-1 justify-center items-center gap-6">
                <Text className="text-white text-2xl opacity-75">Change Due</Text>
                <Text className="text-white font-semibold" style={{ fontSize: 128 }}>
                    ${(change / 100).toFixed(2)}
                </Text>
                <View className="flex-row gap-8">
                    <Pressable
                        className="bg-primary rounded-xl px-12 py-4"
                        onPress={() => setPageState("complete")}
                    >
                        <Text className="text-white text-xl font-semibold">Done</Text>
                    </Pressable>
                </View>
            </View>
        </KeyboardAvoidingView>
    );
}