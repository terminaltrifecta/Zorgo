import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";

export interface FilterPickerOption<T> {
    value: T;
    label: string;
}

interface FilterPickerProps<T> {
    options: FilterPickerOption<T>[];
    value: T;
    onChange: (value: T) => void;
    compareValues?: (a: T, b: T) => boolean;
}

export default function FilterPicker<T>({
    options,
    value,
    onChange,
    compareValues = (a, b) => a === b,
}: FilterPickerProps<T>) {
    const [open, setOpen] = useState(false);

    const selected =
        options.find((option) => compareValues(option.value, value)) ??
        options[0];

    return (
        <View className="flex-1">
            <View
                className={`overflow-hidden rounded-xl border-2 bg-lighterBg ${
                    open ? "border-faintWhite" : "border-transparent"
                }`}
            >
                <Pressable
                    className="p-3 px-4 flex-row items-center justify-between"
                    onPress={() => setOpen((prev) => !prev)}
                >
                    <Text
                        className="text-white text-base font-medium flex-1"
                        numberOfLines={1}
                    >
                        {selected?.label ?? "Select"}
                    </Text>
                    {open ? (
                        <ChevronUp color="white" size={18} />
                    ) : (
                        <ChevronDown color="white" size={18} />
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
                                    className="p-3 px-4"
                                    onPress={() => {
                                        onChange(option.value);
                                        setOpen(false);
                                    }}
                                >
                                    <Text className="text-white text-base">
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
