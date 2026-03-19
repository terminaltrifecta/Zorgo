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
import { Xmark } from "iconoir-react-native";
import { filterNumericInput, parseDollarsToCents } from "./cashHelpers";

export function AmountModal({
    visible,
    title,
    confirmLabel,
    onConfirm,
    onClose,
    loading,
    showNote = true,
}: {
    visible: boolean;
    title: string;
    confirmLabel: string;
    onConfirm: (amount: number, note: string) => void;
    onClose: () => void;
    loading: boolean;
    showNote?: boolean;
}) {
    const [amountInput, setAmountInput] = useState("");
    const [note, setNote] = useState("");

    const cents = parseDollarsToCents(amountInput);
    const valid = cents !== null && cents > 0;

    function handleConfirm() {
        if (!valid || cents === null) return;
        onConfirm(cents, note.trim());
        setAmountInput("");
        setNote("");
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
                        <Text className="text-white text-2xl font-bold">{title}</Text>
                        <TouchableOpacity onPress={onClose}>
                            <Xmark color="white" width={24} height={24} />
                        </TouchableOpacity>
                    </View>

                    <View className="gap-2">
                        <Text className="text-white/60 text-sm">Amount</Text>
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

                    {showNote && (
                        <View className="gap-2">
                            <Text className="text-white/60 text-sm">Note (optional)</Text>
                            <TextInput
                                className="rounded-xl px-4 py-3 text-white"
                                style={{ backgroundColor: "#1e1e28" }}
                                placeholder="Add a note..."
                                placeholderTextColor="#ffffff40"
                                value={note}
                                onChangeText={setNote}
                            />
                        </View>
                    )}

                    <TouchableOpacity
                        onPress={handleConfirm}
                        disabled={!valid || loading}
                        className={`rounded-xl p-4 items-center ${valid && !loading ? "bg-primary" : "bg-white/10"}`}
                    >
                        {loading ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <Text className="text-white text-lg font-bold">{confirmLabel}</Text>
                        )}
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}
