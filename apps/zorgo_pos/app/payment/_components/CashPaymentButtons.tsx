import { useState, useRef } from "react";
import { TextInput, Pressable, View, Text, ScrollView } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";



export default function CashPaymentButtons({
    total,
    onAmountSelected,
    presetMode = "cash",
}: {
    total: number;
    onAmountSelected: (amount: number) => void;
    /** "cash" = bill/rounding presets; "card" = remaining total only + custom ≤ total */
    presetMode?: "cash" | "card";
}) {
    const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
    const [customInput, setCustomInput] = useState("");
    const inputRef = useRef<TextInput>(null);

    const bills = [100, 500, 1000, 2000, 5000, 10000];
    const roundings = [20, 50];
    const options = new Set<number>();
    options.add(total);
    if (presetMode === "cash") {
        for (const r of roundings) {
            const rounded = Math.ceil(total / r) * r;
            if (rounded !== total) options.add(rounded);
        }
        for (const bill of bills) {
            options.add(Math.ceil(total / bill) * bill);
        }
    }
    const cashOptions =
        presetMode === "card"
            ? [total]
            : Array.from(options).sort((a, b) => a - b).slice(0, 5);

    const customCents = Math.round(parseFloat(customInput) * 100);
    const customValid =
        !isNaN(customCents) &&
        customCents > 0 &&
        (presetMode === "cash" || customCents <= total);


    const handleCustomChange = (val: string) => {
        // strip non-numeric except first decimal point
        const sanitized = val
            .replace(/[^0-9.]/g, "")
            .replace(/(\..*?)\..*/g, "$1") // only one decimal
            .replace(/(\.\d{2})\d+/g, "$1"); // max 2 decimal places
        setCustomInput(sanitized);
        setSelectedAmount(null);
    };

    const handlePresetPress = (amount: number) => {
        setSelectedAmount(amount);
        setCustomInput("");
    };

    const effectiveAmount = customValid ? customCents : selectedAmount;
    const isPartial = effectiveAmount !== null && effectiveAmount < total;



    return (
        <ScrollView
            className="flex-1 p-8"
            style={{ backgroundColor: "#32323C" }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ flexGrow: 1 }}
        >
            <Text className="text-white text-center text-2xl opacity-75 mb-4">
                {presetMode === "card"
                    ? "Amount to charge (remaining or less)"
                    : "Choose an amount."}
            </Text>

            <View className="flex-row flex-wrap justify-center gap-3 w-3/4 mx-auto">
                {cashOptions.map((amount) => {
                    const isSelected = selectedAmount === amount && !customValid;
                    return (
                        <Pressable
                            key={amount}
                            onPress={() => handlePresetPress(amount)}
                            className={`flex-1 rounded-xl py-8 border-2 items-center justify-center ${isSelected
                                ? "bg-primary border-primary"
                                : "bg-lighterBg border-faintWhite"
                                }`}
                            style={{ elevation: 10 }}
                        >
                            <Text className="text-3xl font-semibold text-white">
                                {`$${(amount / 100).toFixed(2)}`}
                            </Text>
                        </Pressable>
                    );
                })}

                {/* Custom — input lives inside the button */}
                <Pressable
                    className={`flex-1 rounded-xl py-6 border-2 items-center justify-center ${customValid
                        ? "bg-primary border-primary"
                        : "bg-lighterBg border-faintWhite"
                        }`}
                    style={{ elevation: 10 }}
                    onPress={() => inputRef.current?.focus()}
                >
                    <Text className="text-white text-base opacity-60 mb-1">Custom</Text>
                    <TextInput
                        ref={inputRef}
                        className="text-white text-3xl font-semibold text-center w-full px-2"
                        keyboardType="numeric"
                        placeholder="0.00"
                        placeholderTextColor="#ffffff55"
                        value={customInput}
                        onChangeText={handleCustomChange}
                    />
                </Pressable>
            </View>

            {effectiveAmount !== null && (
                <View className="mt-6 items-center ">
                    <AnimatedButton
                        className="w-[120px] rounded-xl py-6 border-2 items-center justify-center bg-lighterBg border-primary"
                        onPress={() => onAmountSelected(effectiveAmount)}>
                        <Text className="text-white text-base font-semibold">
                            {isPartial
                                ? `Pay $${(effectiveAmount / 100).toFixed(2)} (partial)`
                                : `Confirm $${(effectiveAmount / 100).toFixed(2)}`}
                        </Text>
                    </AnimatedButton>
                </View>
            )}
        </ScrollView>
    );
}
