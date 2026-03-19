import React from "react";
import { View, Text } from "react-native";

export function SummaryRow({
    label,
    value,
    highlight,
}: {
    label: string;
    value: string;
    highlight?: boolean;
}) {
    return (
        <View className="flex-row justify-between items-center py-2 border-b border-white/10">
            <Text className={`text-lg ${highlight ? "text-white font-bold" : "text-white/60"}`}>
                {label}
            </Text>
            <Text className={`text-lg ${highlight ? "text-white font-bold" : "text-white/80"}`}>
                {value}
            </Text>
        </View>
    );
}
