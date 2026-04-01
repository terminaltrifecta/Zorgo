import { SplitLeg } from "./SplitTypeSelector";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Text } from "react-native";
import { View } from "react-native";
import { Pressable } from "react-native";
import SplitLegHeader from "./SplitLegHeader";
import CashPaymentButtons from "./CashPaymentButtons";
import { ActivityIndicator } from "react-native";
import PaymentCollection from "./PaymentCollection";
import BackButton from "../../components/BackButton";
import { CashSolid, CreditCard } from "iconoir-react-native";
import StripeStore from "@zorgo/native/store/StripeStore";
import { Alert } from "react-native";

export default function SplitLegPayment(

    {
        splitLegs,
        splitLegIndex,
        splitCashPaid,
        currentLeg,
        orderId,
        setSplitLegs,
        setSplitLegIndex,
        setSplitCashPaid,
        setSplitCardClientSecret,
        setSplitCardIntentLoading,
        advanceSplitLeg,
        handleSplitCashPayment,
        splitCardClientSecret,
        splitCardIntentLoading,
        setPageState
    }: {
        splitLegs: SplitLeg[];
        splitLegIndex: number;
        splitCashPaid: number | null;
        currentLeg: SplitLeg;
        orderId: number;
        setSplitLegs: any
        setSplitLegIndex: (index: number) => void;
        setSplitCashPaid: (paid: number | null) => void;
        setSplitCardClientSecret: (secret: string | null) => void;
        setSplitCardIntentLoading: (loading: boolean) => void;
        advanceSplitLeg: () => void;
        handleSplitCashPayment: any;
        splitCardClientSecret: string | null;
        splitCardIntentLoading: boolean;
        setPageState: any
    }

) {


    const legLabel = `Part ${splitLegIndex + 1} of ${splitLegs.length}`;

    // Sub-state: change screen for a completed cash leg
    if (splitCashPaid !== null) {
        const change = splitCashPaid - currentLeg.amount;
        return (
            <SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
                <SplitLegHeader legs={splitLegs} currentIndex={splitLegIndex} />
                <Text className="text-white text-center opacity-60 mb-2">{legLabel}</Text>
                <View className="flex-1 justify-center items-center gap-6">
                    <Text className="text-white text-2xl opacity-75">Change Due</Text>
                    <Text className="text-white font-semibold" style={{ fontSize: 96 }}>
                        ${(change / 100).toFixed(2)}
                    </Text>
                    <Pressable className="bg-primary rounded-xl px-12 py-4" onPress={advanceSplitLeg}>
                        <Text className="text-white text-xl font-semibold">
                            {splitLegIndex + 1 < splitLegs.length ? "Next part →" : "Done"}
                        </Text>
                    </Pressable>
                </View>
            </SafeAreaProvider>
        );
    }

    // Sub-state: cash amount picker for this leg
    if (currentLeg.method === "cash") {
        return (
            <SafeAreaProvider className="flex-1" style={{ backgroundColor: "#32323C" }}>
                <SplitLegHeader legs={splitLegs} currentIndex={splitLegIndex} />
                <Text className="text-white text-center opacity-60 mb-2">{legLabel}</Text>
                <CashPaymentButtons
                    key={`split-cash-${splitLegIndex}`}
                    total={currentLeg.amount}
                    onAmountSelected={handleSplitCashPayment}
                />
            </SafeAreaProvider>
        );
    }

    // Sub-state: card reader for this leg
    if (currentLeg.method === "card") {
        if (!splitCardClientSecret) {
            return (
                <SafeAreaProvider
                    className="flex-1 bg-primaryBg justify-center items-center gap-4 p-8"
                    style={{ backgroundColor: "#32323C" }}
                >
                    <SplitLegHeader legs={splitLegs} currentIndex={splitLegIndex} />
                    <ActivityIndicator color="white" size="large" />
                    <Text className="text-white text-xl">Preparing card payment…</Text>
                </SafeAreaProvider>
            );
        }
        return (
            <PaymentCollection
                key={`split-leg-${splitLegIndex}`}
                orderId={orderId}
                totalAmount={currentLeg.amount}
                clientSecret={splitCardClientSecret}
                onCancel={() => {
                    console.log(`[Payment] split card onCancel — leg=${splitLegIndex}, resetting method to null`);
                    setSplitCardClientSecret(null);
                    setSplitLegs((legs: SplitLeg[]) =>
                        legs.map((l, i) => i === splitLegIndex ? { ...l, method: null } : l)
                    );
                }}
                onComplete={advanceSplitLeg}
            />
        );
    }

    // Sub-state: choose cash or card for this leg
    return (
        <SafeAreaProvider className="flex-1 p-8" style={{ backgroundColor: "#32323C" }}>
            <BackButton
                onPress={() => {
                    if (splitLegIndex === 0) {
                        console.log(`[Payment] split method-chooser back — leg=0, going back to choose_split_type`);
                        setPageState("choose_split_type");
                    } else {
                        const prev = splitLegIndex - 1;
                        console.log(`[Payment] split method-chooser back — leg=${splitLegIndex}, going back to leg ${prev}`);
                        setSplitLegs((legs: SplitLeg[]) =>
                            legs.map((l, i) => i === prev ? { ...l, method: null, paid: false } : l)
                        );
                        setSplitLegIndex(prev);
                        setSplitCashPaid(null);
                    }
                }}
            />
            <SplitLegHeader legs={splitLegs} currentIndex={splitLegIndex} />
            <View className="flex-1 justify-center items-center gap-4">
                <Text className="text-white text-center opacity-60 text-lg mb-2">{legLabel}</Text>
                <Text className="text-white font-semibold" style={{ fontSize: 72 }}>
                    ${(currentLeg.amount / 100).toFixed(2)}
                </Text>
                <View className="flex-row gap-4 mt-4">
                    <Pressable
                        className="bg-primaryBg rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
                        onPress={() => {
                            console.log(`[Payment] split method-chooser — leg=${splitLegIndex} selected CASH amount=${currentLeg.amount}`);
                            setSplitLegs((legs: SplitLeg[]) =>
                                legs.map((l, i) => i === splitLegIndex ? { ...l, method: "cash" } : l)
                            );
                        }}
                        style={{ elevation: 10 }}
                    >
                        <CashSolid color="white" width={28} height={28} />
                        <Text className="text-white text-xl font-semibold">Cash</Text>
                    </Pressable>
                    <Pressable
                        className="bg-primary rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2"
                        onPress={async () => {
                            if (!orderId) return;
                            console.log(`[Payment] split method-chooser — leg=${splitLegIndex} selected CARD amount=${currentLeg.amount}`);
                            setSplitCardIntentLoading(true);
                            setSplitCardClientSecret(null);
                            try {
                                const { clientSecret } =
                                    await StripeStore.getState().getOrderPaymentIntent(
                                        orderId,
                                        0,
                                        currentLeg.amount,
                                    );
                                if (!clientSecret) {
                                    throw new Error("No payment intent returned from server.");
                                }
                                setSplitCardClientSecret(clientSecret);
                                setSplitLegs((legs: SplitLeg[]) =>
                                    legs.map((l, i) =>
                                        i === splitLegIndex ? { ...l, method: "card" } : l,
                                    ),
                                );
                            } catch (err) {
                                const message =
                                    err instanceof Error
                                        ? err.message
                                        : "Could not start card payment.";
                                Alert.alert(message);
                                setSplitCardClientSecret(null);
                            } finally {
                                setSplitCardIntentLoading(false);
                            }
                        }}
                        style={{ elevation: 10 }}
                        disabled={splitCardIntentLoading}
                    >
                        {splitCardIntentLoading ? (
                            <ActivityIndicator color="white" size="small" />
                        ) : (
                            <CreditCard color="white" width={28} height={28} />
                        )}
                        <Text className="text-white text-xl font-semibold">
                            {splitCardIntentLoading ? "Preparing…" : "Card"}
                        </Text>
                    </Pressable>
                </View>
            </View>
        </SafeAreaProvider>
    );
}