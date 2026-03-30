import { useMemo, useState } from "react";
import { View, Text } from "react-native";
import NumpadKey from "./NumpadKey";
import { twMerge } from "tailwind-merge";

interface NumericInputPadProps {
    type?: "phone" | "passcode";
    theme?: "light" | "dark";
    maxLength: number;
    onSuccess: (input: string) => void | Promise<void>;
    correctSequence?: string;
}

export default function NumericInputPad({
    type,
    maxLength,
    onSuccess,
    correctSequence,
    theme,
}: NumericInputPadProps) {
    if (!theme) {
        theme = "light";
    }
    const [value, setValue] = useState("");

    const isComplete = value.length === maxLength;

    // Format the display value (e.g., phone number formatting)
    const formattedValue =
        useMemo(() => {
            if (type === "phone" && maxLength === 10) {
                return value.replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3");
            }
            return value;
        }, [value, type, maxLength]) || " ";

    // Add a digit to the input
    const handleDigit = (digit: number) => {
        if (value.length < maxLength) {
            setValue(value + digit);
        }
    };

    // Remove the last digit
    const handleBackspace = () => {
        setValue(value.slice(0, -1));
    };

    // Submit the input
    const handleSubmit = async () => {
        if (!isComplete) return;

        // If there's a correct sequence to match, validate it
        if (correctSequence && value !== correctSequence) {
            setValue("");
            return;
        }

        await onSuccess(value);
    };

    return (
        <View className="items-center">
            {/* Display */}

            <View className="p-4 rounded-xl mb-4 py-10">
                <Text
                    className={twMerge(
                        "w-full text-5xl text-center text-backgroundText opacity-75 font-bold",
                        theme === "dark" && "text-white",
                    )}
                >
                    {formattedValue}
                </Text>
            </View>

            {/* Keypad */}
            <View className="">
                {/* Row 1 */}
                <View className="flex-row">
                    <NumpadKey
                        digit={1}
                        onPress={() => handleDigit(1)}
                        theme={theme}
                    />
                    <NumpadKey
                        digit={2}
                        onPress={() => handleDigit(2)}
                        theme={theme}
                    />
                    <NumpadKey
                        digit={3}
                        onPress={() => handleDigit(3)}
                        theme={theme}
                    />
                </View>

                {/* Row 2 */}
                <View className="flex-row">
                    <NumpadKey
                        digit={4}
                        onPress={() => handleDigit(4)}
                        theme={theme}
                    />
                    <NumpadKey
                        digit={5}
                        onPress={() => handleDigit(5)}
                        theme={theme}
                    />
                    <NumpadKey
                        digit={6}
                        onPress={() => handleDigit(6)}
                        theme={theme}
                    />
                </View>

                {/* Row 3 */}
                <View className="flex-row">
                    <NumpadKey
                        digit={7}
                        onPress={() => handleDigit(7)}
                        theme={theme}
                    />
                    <NumpadKey
                        digit={8}
                        onPress={() => handleDigit(8)}
                        theme={theme}
                    />
                    <NumpadKey
                        digit={9}
                        onPress={() => handleDigit(9)}
                        theme={theme}
                    />
                </View>

                {/* Row 4 */}
                <View className="flex-row">
                    <NumpadKey
                        type="backspace"
                        onPress={handleBackspace}
                        theme={theme}
                    />
                    <NumpadKey
                        digit={0}
                        onPress={() => handleDigit(0)}
                        theme={theme}
                    />
                    <NumpadKey
                        type="submit"
                        onPress={handleSubmit}
                        disabled={!isComplete}
                        theme={theme}
                    />
                </View>
            </View>
        </View>
    );
}
