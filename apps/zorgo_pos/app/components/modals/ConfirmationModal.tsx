import { useState } from "react";
import { View, Text } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import {
    ConfirmationDismissMode,
    ConfirmationModalProps,
} from "@zorgo/universal/types/props";

export default function ConfirmationModal({
    header,
    subtitle,
    description,
    callout,
    buttonLayout = "row",
    confirm,
    reject,
}: ConfirmationModalProps) {
    const goBack = useModalStore((state) => state.goBack);
    const close = useModalStore((state) => state.close);
    const [loading, setLoading] = useState(false);

    const confirmText = confirm.text ?? "Confirm";
    const rejectText = reject.text ?? "Cancel";
    const isRow = buttonLayout === "row";
    const isDestructive = (confirm.variant ?? "default") === "destructive";

    const dismiss = (mode: ConfirmationDismissMode = "back") => {
        mode === "close" ? close() : goBack();
    };

    const handleReject = async () => {
        if (loading) return;
        setLoading(true);
        try {
            await reject.handle?.();
            dismiss(reject.dismissMode);
        } catch (err) {
            console.error("Confirmation reject action failed:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleConfirm = async () => {
        if (loading) return;
        setLoading(true);
        try {
            await confirm.handle?.();
            dismiss(confirm.dismissMode);
        } catch (err) {
            console.error("Confirmation action failed:", err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <View className="p-6 gap-5">
            <View className="gap-1.5">
                <Text className="text-white text-xl font-bold">{header}</Text>
                {subtitle ? (
                    <Text className="text-white/80 text-base font-medium">{subtitle}</Text>
                ) : null}
                {description ? (
                    <Text className="text-white/60 text-sm leading-5">{description}</Text>
                ) : null}
            </View>

            {callout ? (
                <View className="self-start bg-white/10 border border-white/20 rounded-lg px-4 py-2">
                    <Text className="text-white text-base font-semibold">{callout}</Text>
                </View>
            ) : null}

            <View className={isRow ? "flex-row gap-3" : "flex-col gap-2"}>
                <View className={isRow ? "flex-1" : "order-2"}>
                    <AnimatedButton
                        className={`rounded-xl border-2 border-faintWhite items-center ${isRow ? "py-4" : "py-3"}`}
                        onPress={handleReject}
                    >
                        <Text
                            className={`font-semibold ${isRow ? "text-white/70 text-base" : "text-white/60 text-sm font-medium"}`}
                        >
                            {rejectText}
                        </Text>
                    </AnimatedButton>
                </View>
                <View className={isRow ? "flex-1" : "order-1"}>
                    <AnimatedButton
                        className={`rounded-xl py-4 items-center ${isDestructive ? "bg-red-500" : "bg-primary"}`}
                        onPress={handleConfirm}
                    >
                        <Text className={`text-base font-semibold ${isDestructive ? "text-white" : "text-primaryText"}`}>
                            {loading ? "Processing..." : confirmText}
                        </Text>
                    </AnimatedButton>
                </View>
            </View>
        </View>
    );
}
