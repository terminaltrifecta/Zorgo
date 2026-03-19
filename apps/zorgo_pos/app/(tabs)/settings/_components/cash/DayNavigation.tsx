import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { format, isToday, startOfDay, addDays, subDays, isSameDay } from "date-fns";
import { NavArrowLeft, NavArrowRight } from "iconoir-react-native";

export function DayNavigation({
    viewingDate,
    onPrev,
    onNext,
    onPickDate,
}: {
    viewingDate: Date;
    onPrev: () => void;
    onNext: () => void;
    onPickDate: () => void;
}) {
    const today = startOfDay(new Date());
    const isViewingToday = isSameDay(viewingDate, today);
    const nextDisabled = isViewingToday;

    const prevDate = subDays(viewingDate, 1);
    const nextDate = addDays(viewingDate, 1);

    const prevLabel = format(prevDate, "MMM d");
    const currentLabel = isViewingToday
        ? "Today"
        : format(viewingDate, "MMM d, yyyy");
    const nextLabel = format(nextDate, "MMM d");

    return (
        <View className="flex-row items-center justify-between">
            <TouchableOpacity
                onPress={onPrev}
                className="flex-row items-center gap-1 px-3 py-2 rounded-xl"
                style={{ backgroundColor: "#2a2a34" }}
                activeOpacity={0.8}
            >
                <NavArrowLeft color="rgba(255,255,255,0.7)" width={16} height={16} />
                <Text className="text-white/70 font-medium">{prevLabel}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={onPickDate} activeOpacity={0.8}>
                <Text className="text-white text-lg font-bold">{currentLabel}</Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={onNext}
                disabled={nextDisabled}
                className="flex-row items-center gap-1 px-3 py-2 rounded-xl"
                style={{
                    backgroundColor: nextDisabled ? "transparent" : "#2a2a34",
                    opacity: nextDisabled ? 0.3 : 1,
                }}
                activeOpacity={0.8}
            >
                <Text className="text-white/70 font-medium">{nextLabel}</Text>
                <NavArrowRight color="rgba(255,255,255,0.7)" width={16} height={16} />
            </TouchableOpacity>
        </View>
    );
}
