import { useState } from "react";
import { View, Text } from "react-native";
import Slider from "@react-native-community/slider";

function getStepPrecision(step: number) {
    const normalized = String(step);
    if (!normalized.includes(".")) return 0;
    return normalized.split(".")[1]?.length ?? 0;
}

export default function NumericSlider({
    label,
    min,
    max,
    step,
    value,
    onCommit,
    unitSuffix,
}: {
    label: string;
    min: number;
    max: number;
    step: number;
    value: number;
    onCommit: (value: number) => void;
    unitSuffix: string;
}) {
    const [displayValue, setDisplayValue] = useState(value);
    const precision = getStepPrecision(step);
    const formatted = precision > 0 ? displayValue.toFixed(precision) : String(Math.round(displayValue));

    return (
        <View className="w-full py-1">
            <View className="flex-row items-center justify-between mb-2">
                {label ? (
                    <Text className="text-white text-base font-semibold flex-1">{label}</Text>
                ) : null}
                <View
                    style={{
                        backgroundColor: "rgba(196,181,253,0.15)",
                        borderRadius: 6,
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderWidth: 1,
                        borderColor: "rgba(196,181,253,0.3)",
                    }}
                >
                    <Text className="text-zirple-200 text-sm font-semibold tabular-nums">
                        {formatted}{unitSuffix}
                    </Text>
                </View>
            </View>
            <Slider
                minimumValue={min}
                maximumValue={max}
                step={step}
                value={value}
                onValueChange={setDisplayValue}
                onSlidingComplete={onCommit}
                minimumTrackTintColor="rgb(167,139,250)"
                maximumTrackTintColor="rgba(255,255,255,0.12)"
                thumbTintColor="white"
            />
        </View>
    );
}
