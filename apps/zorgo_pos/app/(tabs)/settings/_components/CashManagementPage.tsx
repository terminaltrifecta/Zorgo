import { SessionStore } from "@zorgo/native/store";
import { printMonthlyReport } from "@zorgo/native/store/PrinterStore";
import { LocationStore } from "@zorgo/universal/store";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import { MonthlyReportReturnSchema } from "@zorgo/universal";
import { z } from "zod";
import { API_BASE_URL } from "@zorgo/universal";
import { formatCents } from "./cash/cashHelpers";

type ReportType = z.infer<typeof MonthlyReportReturnSchema>;


const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

const getMonthBounds = (year: number, month: number) => ({
    startDate: new Date(year, month, 1).toISOString(),
    endDate: new Date(year, month + 1, 1).toISOString(),
});

const CARDS: { key: keyof ReportType; label: string; isMoney: boolean }[] = [
    { key: "salesCount", label: "Orders", isMoney: false },
    { key: "grossRevenue", label: "Gross Revenue", isMoney: true },
    { key: "totalRevenue", label: "Total Revenue", isMoney: true },
    { key: "totalRefunds", label: "Refunds", isMoney: true },
    { key: "totalDiscounts", label: "Discounts", isMoney: true },
    { key: "totalTips", label: "Tips", isMoney: true },
    { key: "netRevenue", label: "Net Revenue", isMoney: true },
];

const MonthlyReportPage = () => {
    const selectedLocation = LocationStore((state) => state.selectedLocation);

    const now = new Date();
    const [year, setYear] = useState(now.getFullYear());
    const [month, setMonth] = useState(now.getMonth());
    const [data, setData] = useState<ReportType | null>(null);
    const [loading, setLoading] = useState(false);

    const prevMonth = month === 0 ? 11 : month - 1;
    const prevYear = month === 0 ? year - 1 : year;
    const nextMonth = month === 11 ? 0 : month + 1;
    const nextYear = month === 11 ? year + 1 : year;

    const goToPrev = () => { setMonth(prevMonth); setYear(prevYear); };
    const goToNext = () => { setMonth(nextMonth); setYear(nextYear); };

    useEffect(() => {
        if (!selectedLocation) return;

        const { startDate, endDate } = getMonthBounds(year, month);
        const params = new URLSearchParams({
            locationId: String(selectedLocation.location_id),
            startDate,
            endDate,
        });

        setLoading(true);
        setData(null);

        const fetchReport = async () => {
            const headers = await SessionStore.getState().getAuthHeaders();

            const res = await fetch(`${API_BASE_URL}/get-monthly-report?${params}`, { headers });
            const json = await res.json();

            if (json.error) throw new Error(JSON.stringify(json.error));
            setData(json as ReportType);
        };

        fetchReport()
            .catch((e) => Alert.alert("Failed to load report", e.message))
            .finally(() => setLoading(false));
    }, [year, month, selectedLocation]);

    return (
        <ScrollView className="flex-1 bg-transparent">
            <View className="flex flex-col gap-6 p-4">

                {/* Header */}
                <Text className="text-4xl font-bold text-white">Monthly Report</Text>

                {/* Month selector */}
                <View className="flex-row justify-around items-center">
                    <Pressable onPress={goToPrev}>
                        <Text className="text-white text-base font-semibold opacity-40">
                            {MONTH_NAMES[prevMonth]}
                        </Text>
                    </Pressable>

                    <Text className="text-white text-xl font-bold">
                        {MONTH_NAMES[month]} {year}
                    </Text>

                    <Pressable onPress={goToNext}>
                        <Text className="text-white text-base font-semibold opacity-40">
                            {MONTH_NAMES[nextMonth]}
                        </Text>
                    </Pressable>
                </View>

                {/* Location guard */}
                {!selectedLocation && (
                    <Text className="text-white opacity-60 text-center mt-4">
                        Select a location to view its report.
                    </Text>
                )}

                {/* Loading */}
                {loading && (
                    <ActivityIndicator size="large" color="rgba(255,255,255,0.6)" className="mt-8" />
                )}

                {/* Cards */}
                {data && !loading && (
                    <View className="flex flex-col gap-3">
                        {CARDS.map(({ key, label, isMoney }) => {
                            const value = data[key];
                            const isNegative = value < 0;
                            return (
                                <View
                                    key={key}
                                    className="rounded-xl p-4 flex-row justify-between items-center"
                                    style={{ backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}
                                >
                                    <Text className="text-white text-base font-semibold opacity-75">
                                        {label}
                                    </Text>
                                    <Text
                                        className="text-white text-lg font-bold"
                                        style={isNegative ? { color: "#f87171" } : undefined}
                                    >
                                        {isMoney ? formatCents(value) : value.toLocaleString()}
                                    </Text>
                                </View>
                            );
                        })}
                    </View>
                )}

                {/* Print button */}
                {data && !loading && (
                    <Pressable
                        onPress={() => printMonthlyReport({
                            ...data,
                            month,
                            year,
                            locationName: selectedLocation?.name,
                        })}
                        className="rounded-xl border-2 border-faintWhite flex-row items-center justify-center p-3 mt-2"
                        style={{ backgroundColor: "rgba(255,255,255,0.06)" }}
                    >
                        <Text className="text-white text-lg font-bold">Print Report</Text>
                    </Pressable>
                )}

            </View>
        </ScrollView>
    );
};

export default MonthlyReportPage;