import { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { ChevronLeft, Trash } from "lucide-react-native";

interface ModalBaseProps {
    title: string;
    description: string;
    isModified?: boolean;
    onSave: () => void;
    saveDisabled?: boolean;
    onDelete?: () => void;
    deleteLabel?: string;
    children: ReactNode;
}

export default function ModalBase({
    title,
    description,
    isModified = false,
    onSave,
    saveDisabled,
    onDelete,
    deleteLabel = "Delete",
    children,
}: ModalBaseProps) {
    const goBack = useModalStore((state) => state.goBack);
    const insets = useSafeAreaInsets();

    return (
        <View className="flex-1">
            <View
                className="bg-darkerBg border-b-[3px] border-black/20"
                style={{ paddingTop: insets.top, elevation: 10, zIndex: 1000 }}
            >
                <View className="flex-row items-center gap-4 py-6 px-6">
                    <Pressable
                        onPress={goBack}
                        hitSlop={12}
                        className="shrink-0"
                    >
                        <ChevronLeft color="white" size={25} strokeWidth={2} />
                    </Pressable>

                    <View className="flex-1 gap-1 min-w-0">
                        <Text className="text-white text-2xl font-bold">
                            {title}
                        </Text>
                        <Text className="text-white/60 text-lg">
                            {description}
                        </Text>
                    </View>

                    {isModified ? (
                        <Pressable
                            onPress={onSave}
                            disabled={saveDisabled}
                            className={`rounded-xl bg-white px-4 py-2 shrink-0 ${saveDisabled ? "opacity-50" : ""}`}
                        >
                            <Text className="text-primaryBg font-semibold text-base">
                                Save
                            </Text>
                        </Pressable>
                    ) : null}
                </View>
            </View>

            <ScrollView
                className="flex-1 px-6 bg-primaryBg"
                contentContainerClassName="gap-8 pt-6 pb-8"
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {children}

                {onDelete ? (
                    <View className="gap-3 pt-6 border-t border-white/10">
                        <Text className="text-white/50 text-sm font-medium uppercase tracking-wide">
                            Danger zone
                        </Text>
                        <Pressable
                            onPress={onDelete}
                            className="rounded-xl border-2 border-faintWhite bg-[#FF4343] py-4 items-center justify-center flex-row gap-2"
                        >
                            <Trash color="white" size={20} strokeWidth={2.5} />
                            <Text className="text-white text-lg font-semibold">
                                {deleteLabel}
                            </Text>
                        </Pressable>
                    </View>
                ) : null}
            </ScrollView>
        </View>
    );
}
