import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    ActivityIndicator,
} from "react-native";
import { Xmark } from "iconoir-react-native";
import { filterNumericInput, parseDollarsToCents, formatCents } from "./cashHelpers";
import BrandingStore from "@zorgo/universal/store/BrandingStore";
import BackdropModal from "../../../../components/BackdropModal";

export function OpenDrawerModal({
    visible,
    defaultAmount,
    onConfirm,
    onClose,
    loading,
    requireAction = false,
}: {
    visible: boolean;
    defaultAmount: number;
    onConfirm: (startingCash: number) => void;
    onClose: () => void;
    loading: boolean;
    requireAction?: boolean;
}) {
    const [amountInput, setAmountInput] = useState("");
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    useEffect(() => {
        if (visible) {
            setAmountInput(defaultAmount > 0 ? (defaultAmount / 100).toFixed(2) : "");
        }
    }, [visible, defaultAmount]);

    const cents = parseDollarsToCents(amountInput);
    const valid = cents !== null && cents >= 0;

    function handleConfirm() {
        if (!valid || cents === null) return;
        onConfirm(cents);
        setAmountInput("");
    }

    return (
        <BackdropModal
            visible={visible}
            onClose={onClose}
            dismissible={!requireAction}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                className="justify-center items-center"
            >
                <View className="w-96 rounded-2xl p-6 gap-4" style={{ backgroundColor: "#2a2a34" }}>
                    <View className="flex-row justify-between items-center">
                        <Text className="text-white text-2xl font-bold">Open Drawer</Text>
                        {!requireAction && (
                            <TouchableOpacity onPress={onClose}>
                                <Xmark color="white" width={24} height={24} />
                            </TouchableOpacity>
                        )}
                    </View>

                    <Text className="text-white/60">
                        {requireAction
                            ? "You must open a drawer session before continuing."
                            : "Enter the starting cash amount for this session."}
                    </Text>

                    <View className="gap-2">
                        <Text className="text-white/60 text-sm">Starting Cash</Text>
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
                        {defaultAmount > 0 && (
                            <Text className="text-white/40 text-xs">
                                Default: {formatCents(defaultAmount)}
                            </Text>
                        )}
                    </View>

                    <TouchableOpacity
                        onPress={handleConfirm}
                        disabled={!valid || loading}
                        className="rounded-xl p-4 items-center"
                        style={{
                            backgroundColor:
                                valid && !loading ? primaryColor : "rgba(255,255,255,0.1)",
                        }}
                    >
                        {loading ? (
                            <ActivityIndicator
                                color={valid ? primaryText : "white"}
                            />
                        ) : (
                            <Text
                                className="text-lg font-bold"
                                style={{
                                    color: valid ? primaryText : "white",
                                }}
                            >
                                Open Drawer
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </BackdropModal>
    );
}
