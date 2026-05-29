import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";

export interface OptionPickerOption<T> {
    value: T;
    label: string;
}

interface OptionPickerProps<T> {
    label: string;
    options: OptionPickerOption<T>[];
    value: T;
    onChange: (value: T) => void;
    compareValues?: (a: T, b: T) => boolean;
}

export default function OptionPicker<T>({
    label,
    options,
    value,
    onChange,
    compareValues = (a, b) => JSON.stringify(a) === JSON.stringify(b),
}: OptionPickerProps<T>) {
    const [open, setOpen] = useState(false);

    const selected =
        options.find((option) => compareValues(option.value, value)) ??
        options[0];

    return (
        <View className="gap-2">
            <Text className="text-white/60">{label}</Text>
            <View
                className={`overflow-hidden rounded-xl border-2 bg-lighterBg ${
                    open ? "border-faintWhite" : "border-transparent"
                }`}
            >
                <Pressable
                    className="p-4 flex-row items-center justify-between"
                    onPress={() => setOpen((prev) => !prev)}
                >
                    <Text className="text-white text-lg">
                        {selected?.label ?? "Select"}
                    </Text>
                    {open ? (
                        <ChevronUp color="white" size={20} />
                    ) : (
                        <ChevronDown color="white" size={20} />
                    )}
                </Pressable>

                {open ? (
                    <View className="bg-primaryBg">
                        {options.map((option, index) => {
                            const isSelected = compareValues(
                                option.value,
                                value,
                            );
                            if (isSelected) return null;

                            return (
                                <Pressable
                                    key={`${option.label}-${index}`}
                                    className="p-3 px-6"
                                    onPress={() => {
                                        onChange(option.value);
                                        setOpen(false);
                                    }}
                                >
                                    <Text className="text-white text-lg">
                                        {option.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                ) : null}
            </View>
        </View>
    );
}
