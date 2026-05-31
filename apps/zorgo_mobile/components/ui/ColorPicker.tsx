import { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { formFieldClassName } from "./inputStyles";

const HEX_REGEX = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;

interface ColorPickerProps {
    value: string;
    onChange: (color: string) => void;
    label?: string;
}

export function ColorPicker({ value, onChange, label }: ColorPickerProps) {
    const [inputValue, setInputValue] = useState(value);
    const [isValid, setIsValid] = useState(true);

    useEffect(() => {
        setInputValue(value);
    }, [value]);

    const handleInputChange = (raw: string) => {
        let newValue = raw;

        if (newValue && !newValue.startsWith("#")) {
            newValue = "#" + newValue;
        }

        setInputValue(newValue);

        if (HEX_REGEX.test(newValue)) {
            setIsValid(true);
            onChange(newValue);
        } else {
            setIsValid(false);
        }
    };

    const swatchColor = isValid ? inputValue : "#FFFFFF";

    return (
        <View className="gap-2">
            {label ? (
                <Text className="text-xl text-white/60">{label}</Text>
            ) : null}
            <View className="flex-row gap-3">
                <View
                    className="aspect-square self-stretch rounded-xl border-2 border-faintWhite"
                    style={{ backgroundColor: swatchColor }}
                />
                <TextInput
                    value={inputValue}
                    onChangeText={handleInputChange}
                    placeholder="#000000"
                    placeholderTextColor="rgba(255,255,255,0.4)"
                    maxLength={7}
                    autoCapitalize="characters"
                    className={[
                        `flex-1 ${formFieldClassName} font-mono uppercase`,
                        isValid
                            ? ""
                            : "border-red-500/60 bg-red-500/10 text-red-200",
                    ].join(" ")}
                />
            </View>
            {!isValid ? (
                <Text className="text-lg text-red-300">
                    Please enter a valid hex color (e.g., #6636BF)
                </Text>
            ) : null}
        </View>
    );
}
