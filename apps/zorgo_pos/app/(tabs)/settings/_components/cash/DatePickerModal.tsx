import React, { useState } from "react";
import { Modal, View, Text, TouchableOpacity } from "react-native";
import {
    format,
    isSameDay,
    isToday,
    startOfMonth,
    getDaysInMonth,
    getDay,
    setDate,
    addMonths,
    subMonths,
    isAfter,
    startOfDay,
} from "date-fns";
import { NavArrowLeft, NavArrowRight } from "iconoir-react-native";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

export function DatePickerModal({
    visible,
    selectedDate,
    onSelect,
    onClose,
    maxDate,
}: {
    visible: boolean;
    selectedDate: Date;
    onSelect: (date: Date) => void;
    onClose: () => void;
    maxDate?: Date;
}) {
    const [viewingMonth, setViewingMonth] = useState(selectedDate);
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    const today = startOfDay(new Date());
    const effectiveMax = maxDate ?? today;

    const monthStart = startOfMonth(viewingMonth);
    const daysInMonth = getDaysInMonth(viewingMonth);
    const daysBeforeMonth = getDay(monthStart);

    const rows: number[][] = [];
    let currentRow: number[] = [];
    for (let i = 0; i < daysInMonth; i++) {
        if (i === 0) {
            for (let j = 0; j < daysBeforeMonth; j++) currentRow.push(-1);
        }
        currentRow.push(i + 1);
        if (currentRow.length === 7) {
            rows.push(currentRow);
            currentRow = [];
        }
    }
    if (currentRow.length > 0) {
        while (currentRow.length < 7) currentRow.push(-1);
        rows.push(currentRow);
    }

    function handleDayPress(day: number) {
        const chosen = startOfDay(setDate(viewingMonth, day));
        if (isAfter(chosen, effectiveMax)) return;
        onSelect(chosen);
        onClose();
    }

    const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <TouchableOpacity
                className="flex-1 justify-center items-center"
                style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
                activeOpacity={1}
                onPress={onClose}
            >
                <TouchableOpacity
                    activeOpacity={1}
                    className="rounded-2xl p-6 gap-4 w-80"
                    style={{ backgroundColor: "#2a2a34" }}
                >
                    {/* Month navigation */}
                    <View className="flex-row items-center justify-between">
                        <TouchableOpacity onPress={() => setViewingMonth(subMonths(viewingMonth, 1))}>
                            <NavArrowLeft color="white" width={22} height={22} />
                        </TouchableOpacity>
                        <Text className="text-white text-lg font-bold">
                            {format(viewingMonth, "MMMM yyyy")}
                        </Text>
                        <TouchableOpacity
                            onPress={() => setViewingMonth(addMonths(viewingMonth, 1))}
                            disabled={isAfter(startOfMonth(addMonths(viewingMonth, 1)), effectiveMax)}
                        >
                            <NavArrowRight
                                color={
                                    isAfter(startOfMonth(addMonths(viewingMonth, 1)), effectiveMax)
                                        ? "rgba(255,255,255,0.2)"
                                        : "white"
                                }
                                width={22}
                                height={22}
                            />
                        </TouchableOpacity>
                    </View>

                    {/* Day-of-week headers */}
                    <View className="flex-row justify-between">
                        {DAY_LABELS.map((label, i) => (
                            <View key={i} className="w-9 items-center">
                                <Text className="text-white/40 text-xs font-semibold">{label}</Text>
                            </View>
                        ))}
                    </View>

                    {/* Calendar grid */}
                    <View className="gap-1">
                        {rows.map((row, rowIdx) => (
                            <View key={rowIdx} className="flex-row justify-between">
                                {row.map((day, colIdx) => {
                                    if (day === -1) {
                                        return <View key={colIdx} className="w-9 h-9" />;
                                    }
                                    const cellDate = startOfDay(setDate(viewingMonth, day));
                                    const isSelected = isSameDay(cellDate, selectedDate);
                                    const isTodayCell = isToday(cellDate);
                                    const isFuture = isAfter(cellDate, effectiveMax);

                                    return (
                                        <TouchableOpacity
                                            key={colIdx}
                                            onPress={() => handleDayPress(day)}
                                            disabled={isFuture}
                                            className="w-9 h-9 rounded-full items-center justify-center"
                                            style={{
                                                backgroundColor: isSelected
                                                    ? primaryColor
                                                    : isTodayCell
                                                      ? "rgba(255,255,255,0.2)"
                                                      : "transparent",
                                            }}
                                        >
                                            <Text
                                                className={`text-sm ${
                                                    isSelected ? "font-bold" : "font-medium"
                                                }`}
                                                style={{
                                                    color: isFuture
                                                        ? "rgba(255,255,255,0.2)"
                                                        : isSelected
                                                          ? primaryText
                                                          : "white",
                                                }}
                                            >
                                                {day}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        ))}
                    </View>
                </TouchableOpacity>
            </TouchableOpacity>
        </Modal>
    );
}
