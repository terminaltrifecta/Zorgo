import React, { useState } from "react";
import {
    Modal,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    ActivityIndicator,
} from "react-native";
import { Xmark, ArrowRight } from "iconoir-react-native";
import { filterNumericInput, parseDollarsToCents, formatCents } from "./cashHelpers";
import { SummaryRow } from "./SummaryRow";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

type CloseStep = "count" | "confirm";

export function CloseDrawerModal({
    visible,
    expectedCash,
    onConfirm,
    onClose,
    loading,
}: {
    visible: boolean;
    expectedCash: number;
    onConfirm: (actualCash: number) => void;
    onClose: () => void;
    loading: boolean;
}) {
    const [step, setStep] = useState<CloseStep>("count");
    const [amountInput, setAmountInput] = useState("");
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    const cents = parseDollarsToCents(amountInput);
    const valid = cents !== null && cents >= 0;
    const variance = valid && cents !== null ? cents - expectedCash : null;

    function handleClose() {
        setStep("count");
        setAmountInput("");
        onClose();
    }

    return (
        <Modal visible={visible} transparent animationType="fade">
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                className="flex-1 justify-center items-center"
                style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
            >
                <View className="w-96 rounded-2xl p-6 gap-4" style={{ backgroundColor: "#2a2a34" }}>
                    <View className="flex-row justify-between items-center">
                        <Text className="text-white text-2xl font-bold">Close Drawer</Text>
                        <TouchableOpacity onPress={handleClose}>
                            <Xmark color="white" width={24} height={24} />
                        </TouchableOpacity>
                    </View>

                    {step === "count" ? (
                        <>
                            <Text className="text-white/60">
                                Count the cash in the drawer and enter the total below.
                            </Text>

                            <View className="gap-2">
                                <Text className="text-white/60 text-sm">Actual Cash in Drawer</Text>
                                <TextInput
                                    className="rounded-xl px-4 py-3 text-white text-xl"
                                    style={{ backgroundColor: "#1e1e28" }}
                                    keyboardType="decimal-pad"
                                    placeholder="0.00"
                                    placeholderTextColor="#ffffff40"
                                    value={amountInput}
                                    onChangeText={(t) => setAmountInput(filterNumericInput(t))}
                                    autoFocus
                                />
                            </View>

                            <TouchableOpacity
                                onPress={() => setStep("confirm")}
                                disabled={!valid}
                                className="rounded-xl p-4 flex-row items-center justify-center gap-2"
                                style={{
                                    backgroundColor: valid
                                        ? primaryColor
                                        : "rgba(255,255,255,0.1)",
                                }}
                            >
                                <Text
                                    className="text-lg font-bold"
                                    style={{ color: valid ? primaryText : "white" }}
                                >
                                    Next
                                </Text>
                                <ArrowRight
                                    color={valid ? primaryText : "white"}
                                    width={20}
                                    height={20}
                                />
                            </TouchableOpacity>
                        </>
                    ) : (
                        <>
                            <View className="rounded-xl p-4 gap-3" style={{ backgroundColor: "#1e1e28" }}>
                                <SummaryRow label="Expected Cash" value={formatCents(expectedCash)} />
                                <SummaryRow label="Actual Cash" value={formatCents(cents ?? 0)} />
                                <View className="flex-row justify-between items-center pt-2">
                                    <Text className="text-white font-bold text-lg">Variance</Text>
                                    <Text
                                        className="text-lg font-bold"
                                        style={{
                                            color: variance !== null && variance >= 0 ? "#4ade80" : "#f87171",
                                        }}
                                    >
                                        {variance !== null
                                            ? (variance >= 0 ? "+" : "") + formatCents(variance)
                                            : "—"}
                                    </Text>
                                </View>
                            </View>

                            <Text className="text-white/50 text-sm text-center">
                                This will close the session and save the results to the database.
                            </Text>

                            <View className="flex-row gap-3">
                                <TouchableOpacity
                                    onPress={() => setStep("count")}
                                    className="flex-1 rounded-xl p-4 items-center bg-white/10"
                                >
                                    <Text className="text-white text-lg font-bold">Back</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={() => cents !== null && onConfirm(cents)}
                                    disabled={loading}
                                    className="flex-1 rounded-xl p-4 items-center bg-red-500"
                                >
                                    {loading ? (
                                        <ActivityIndicator color="white" />
                                    ) : (
                                        <Text className="text-white text-lg font-bold">Close Drawer</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </>
                    )}
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}
