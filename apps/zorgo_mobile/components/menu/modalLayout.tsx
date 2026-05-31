import { Pressable, Text, View } from "react-native";
import { Plus } from "lucide-react-native";
import { formFieldFullWidthClassName } from "../ui/inputStyles";

export function ModalSeparator() {
    return <View className="h-[1px] bg-white/10 w-full" />;
}

interface ModalSectionHeaderProps {
    title: string;
    onAdd?: () => void;
}

export function ModalSectionHeader({ title, onAdd }: ModalSectionHeaderProps) {
    return (
        <View className="flex-row items-center justify-between">
            <Text className="text-white text-xl font-bold">{title}</Text>
            {onAdd ? (
                <Pressable
                    className="bg-primaryBg rounded-full p-3"
                    onPress={onAdd}
                    hitSlop={8}
                >
                    <Plus color="white" size={20} strokeWidth={2} />
                </Pressable>
            ) : null}
        </View>
    );
}

interface ModalReadOnlyFieldProps {
    label: string;
    value: string;
}

export function ModalReadOnlyField({ label, value }: ModalReadOnlyFieldProps) {
    return (
        <View className="gap-2">
            <Text className="text-white/60">{label}</Text>
            <View className={formFieldFullWidthClassName}>
                <Text className="text-white text-lg">{value}</Text>
            </View>
        </View>
    );
}

export const modalListRowClassName = "gap-1 py-2";

export const modalListRowPressableClassName =
    "py-2 flex-row items-center justify-between gap-3";
