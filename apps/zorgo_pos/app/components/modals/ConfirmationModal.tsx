import { View, Text } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

export interface ConfirmationModalProps {
    header: string;
    subtitle?: string;
    description?: string;
    /** Short pill text displayed between the description and buttons (e.g. "Save $4.80"). */
    badge?: string;
    /** "row" (default) = side-by-side equal buttons; "column" = stacked, confirm on top. */
    buttonLayout?: "row" | "column";
    
    confirm: {
        handle: () => void;
        text?: string;
        closeAllOnPress?: boolean;
    }

    reject: {
        handle: () => void;
        text?: string;
        closeAllOnPress?: boolean;
    }
}

export default function ConfirmationModal({
    header,
    subtitle,
    description,
    badge,
    buttonLayout = "row",
    confirm,
    reject,
}: ConfirmationModalProps) {
    const goBack = useModalStore((state) => state.goBack);
    const close = useModalStore((state) => state.close);

    const handleReject = () => {
        reject.handle?.();
        reject.closeAllOnPress ? close() : goBack();
    };

    const handleConfirm = () => {
        confirm.handle?.();
        confirm.closeAllOnPress ? close() : goBack();
    };

    const isRow = buttonLayout === "row";

    return (
        <View className="p-6 gap-5">
            {/* Text content */}
            <View className="gap-1.5">
                <Text className="text-white text-xl font-bold">{header}</Text>
                {subtitle ? (
                    <Text className="text-white/80 text-base font-medium">{subtitle}</Text>
                ) : null}
                {description ? (
                    <Text className="text-white/60 text-sm leading-5">{description}</Text>
                ) : null}
            </View>

            {/* Optional savings / highlight badge */}
            {badge ? (
                <View className="self-start bg-white/10 border border-white/20 rounded-lg px-4 py-2">
                    <Text className="text-white text-base font-semibold">{badge}</Text>
                </View>
            ) : null}

            {/* Buttons */}
            <View className={isRow ? "flex-row gap-3" : "flex-col gap-2"}>
                {isRow ? (
                    <>
                        <View className="flex-1">
                            <AnimatedButton
                                className="rounded-xl border-2 border-faintWhite py-4 items-center"
                                onPress={handleReject}
                            >
                                <Text className="text-white/70 text-base font-semibold">{reject.text}</Text>
                            </AnimatedButton>
                        </View>
                        <View className="flex-1">
                            <AnimatedButton
                                className="rounded-xl bg-primary py-4 items-center"
                                onPress={handleConfirm}
                            >
                                <Text className="text-primaryText text-base font-semibold">{confirm.text}</Text>
                            </AnimatedButton>
                        </View>
                    </>
                ) : (
                    <>
                        <AnimatedButton
                            className="rounded-xl bg-primary py-4 items-center"
                            onPress={handleConfirm}
                        >
                            <Text className="text-primaryText text-base font-semibold">{confirm.text}</Text>
                        </AnimatedButton>
                        <AnimatedButton
                            className="rounded-xl border-2 border-faintWhite py-3 items-center"
                            onPress={handleReject}
                        >
                            <Text className="text-white/60 text-sm font-medium">{reject.text}</Text>
                        </AnimatedButton>
                    </>
                )}
            </View>
        </View>
    );
}
