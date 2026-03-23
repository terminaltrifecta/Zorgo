import { useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

interface CustomAmountInputModalProps {
    onConfirm: (amount: number) => void;
    placeholder?: string;
}

export default function CustomAmountInputModal({
    onConfirm,
    placeholder = "Enter amount...",
}: CustomAmountInputModalProps) {
    const [amountString, setAmountString] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const close = useModalStore((state) => state.close);
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    const handleConfirm = () => {
        if (amountString.length === 0) {
            setShowWarning(true);
            return;
        }

        const amount = parseFloat(amountString);
        if (isNaN(amount) || amount < 0) {
            setShowWarning(true);
            return;
        }

        setShowWarning(false);
        onConfirm(amount);
        close();
    };

    return (
        <View className="flex-1 justify-center items-center">
            <View className="w-full max-w-md">
                {showWarning && (
                    <Text className="text-red-500 mb-2 text-lg">
                        Invalid amount. Please try again.
                    </Text>
                )}
                <TextInput
                    value={amountString}
                    keyboardType="numeric"
                    onChangeText={setAmountString}
                    placeholder={placeholder}
                    placeholderTextColor="rgba(255,255,255,0.5)"
                    className="px-4 py-4 border-2 rounded-xl border-faintWhite text-2xl text-white"
                    autoFocus
                />
                <Pressable
                    className="p-4 rounded-xl mt-4 border-2 border-faintWhite"
                    style={{ elevation: 10, backgroundColor: primaryColor }}
                    onPress={handleConfirm}
                >
                    <Text
                        className="text-center text-xl font-semibold"
                        style={{ color: primaryText }}
                    >
                        Confirm
                    </Text>
                </Pressable>
            </View>
        </View>
    );
}
