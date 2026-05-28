import { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { CornerDownLeft, Trash } from "lucide-react-native";

interface ModalBaseProps {
    title: string;
    description: string;
    saveLabel: string;
    onSave: () => void;
    saveDisabled?: boolean;
    onDelete?: () => void;
    children: ReactNode;
}

export default function ModalBase({
    title,
    description,
    saveLabel,
    onSave,
    saveDisabled,
    onDelete,
    children,
}: ModalBaseProps) {
    const stack = useModalStore((state) => state.stack);
    const goBack = useModalStore((state) => state.goBack);

    return (
        <View className="flex-1">
            <View className="flex-row items-start justify-between gap-4 pb-4">
                <View className="flex-1 gap-2 pr-12">
                    <Text className="text-white text-3xl font-bold">{title}</Text>
                    <Text className="text-white/60 text-base">{description}</Text>
                </View>

                {onDelete ? (
                    <Pressable
                        className="absolute right-0 top-0 rounded-xl bg-red-500 p-4"
                        onPress={onDelete}
                    >
                        <Trash color="white" size={18} />
                    </Pressable>
                ) : null}
            </View>

            <ScrollView
                className="flex-1"
                contentContainerClassName="gap-8 pb-6"
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {children}
            </ScrollView>

            <View className="flex-row gap-4 border-t border-white/10 pt-4 mt-2">
                {stack.length > 1 ? (
                    <Pressable
                        onPress={goBack}
                        className="flex-row items-center justify-center gap-2 rounded-xl bg-lightestBg/60 px-4 py-3"
                    >
                        <Text className="text-white/80 font-medium">Return</Text>
                        <CornerDownLeft color="rgba(255,255,255,0.8)" size={20} />
                    </Pressable>
                ) : null}
                <Pressable
                    onPress={onSave}
                    disabled={saveDisabled}
                    className={`flex-1 items-center rounded-xl bg-lightestBg py-3 ${saveDisabled ? "opacity-50" : ""}`}
                >
                    <Text className="text-white font-semibold text-lg">
                        {saveLabel}
                    </Text>
                </Pressable>
            </View>
        </View>
    );
}
