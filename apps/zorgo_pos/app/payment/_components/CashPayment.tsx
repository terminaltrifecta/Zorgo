import { KeyboardAvoidingView, Platform, Pressable, View, Text } from "react-native";
import BackButton from "../../components/BackButton";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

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
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
            <BackButton onPress={() => setPageState("awaiting_action")} />
            <View className="flex-1 justify-center items-center gap-6">
                <Text className="text-white text-2xl opacity-75">Change Due</Text>
                <Text className="text-white font-semibold" style={{ fontSize: 128 }}>
                    ${(change / 100).toFixed(2)}
                </Text>
                <View className="flex-row gap-8">
                    <AnimatedButton
                        className="w-[120px] rounded-xl py-6 border-2 items-center justify-center bg-lighterBg border-primary"
                        onPress={() => setPageState("complete")}
                    >
                        <Text className="text-white text-xl font-semibold">Done</Text>
                    </AnimatedButton>
                </View>
            </View>
        </KeyboardAvoidingView>
    );
}