import React from "react";
import { Text, View } from "react-native";
import type { MonthlyReportData } from "../../universal/interfaces";
import { sizeStyles } from "../../universal/utils/receiptUtils";

const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

function formatCents(cents: number): string {
    const sign = cents < 0 ? "-" : "";
    return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

interface MonthlyReportProps {
    data: MonthlyReportData;
    layoutWidth?: number;
}

export default function MonthlyReport({ data, layoutWidth = 350 }: MonthlyReportProps) {
    const {
        month, year, locationName,
        salesCount, grossRevenue, totalRevenue,
        totalRefunds, totalDiscounts, totalTips, netRevenue,
    } = data;

    const sizes = sizeStyles.medium;

    return (
        <View style={{ width: layoutWidth }} className={["bg-white flex flex-col", sizes.container].join(" ")}>
            {/* Header */}
            <View className="items-center">
                <Text className={[sizes.total, "text-black"].join(" ")}>MONTHLY REPORT</Text>
                <Text className={[sizes.headerText, "text-gray-600 mt-0.5"].join(" ")}>{MONTH_NAMES[month]} {year}</Text>
                {!!locationName && (
                    <Text className={[sizes.footer, "text-gray-500 mt-0.5"].join(" ")}>{locationName}</Text>
                )}
                <View className="w-full border-t border-gray-300 mt-2" />
            </View>

            {/* Summary rows */}
            <View className="flex flex-col gap-1">
                {[
                    { label: "Orders", value: salesCount.toLocaleString() },
                    { label: "Gross Revenue", value: formatCents(grossRevenue) },
                    { label: "Refunds", value: formatCents(totalRefunds) },
                    { label: "Discounts", value: formatCents(totalDiscounts) },
                    { label: "Tips", value: formatCents(totalTips) },
                    { label: "Total Revenue", value: formatCents(totalRevenue) },
                ].map(({ label, value }) => (
                    <View key={label} className="flex-row justify-between">
                        <Text className={[sizes.price, "text-gray-600"].join(" ")}>{label}</Text>
                        <Text className={[sizes.price, "text-gray-600"].join(" ")}>{value}</Text>
                    </View>
                ))}
                <View className="border-t border-gray-300 mt-1" />
                <View className="flex-row justify-between">
                    <Text className={[sizes.total, "text-black"].join(" ")}>Net Revenue</Text>
                    <Text className={[sizes.total, netRevenue < 0 ? "text-red-600" : "text-black"].join(" ")}>
                        {formatCents(netRevenue)}
                    </Text>
                </View>
            </View>

            {/* Footer */}
            <View className="border-t border-gray-300 mt-1" />
            <Text className={[sizes.footer, "text-gray-400 text-center"].join(" ")}>Zorgo POS</Text>
        </View>
    );
}
