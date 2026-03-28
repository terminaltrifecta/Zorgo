import React, { useEffect, useMemo, useState } from "react";
import {
    Modal,
    TouchableOpacity,
    View,
    Pressable,
    StyleSheet,
    Platform,
    type ViewStyle,
} from "react-native";
import * as NavigationBar from "expo-navigation-bar";
import { Text } from "react-native";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import BrandingStore from "@zorgo/universal/store/BrandingStore";
import { localDayOrderBounds } from "@zorgo/universal";
import {
    format,
    isSameDay,
    isToday,
    startOfMonth,
    getDaysInMonth,
    getDay,
    setDate,
    addYears,
    subYears,
    getYear,
} from "date-fns";
import { NavArrowDown, NavArrowLeft, NavArrowRight } from "iconoir-react-native";

const LIGHTER_BG = "#44444E";
const FALLBACK_PRIMARY = "#9943E9";
const FALLBACK_PRIMARY_TEXT = "#FFFFFF";

export type CalendarModalProps = {
    /** @deprecated Prefer `visible` + `onClose` */
    calendarOpen?: boolean;
    setCalendarOpen?: (value: boolean) => void;
    visible?: boolean;
    onClose?: () => void;
    onLoadingChange?: (loading: boolean) => void;
};

function buildDayRows(viewingDate: Date): number[][] {
    const monthStart = startOfMonth(viewingDate);
    const daysInMonth = getDaysInMonth(viewingDate);
    const daysBeforeMonth = getDay(monthStart);

    const rows: number[][] = [];
    let curRow: number[] = [];

    for (let i = 0; i < daysInMonth; i++) {
        if (i === 0) {
            for (let j = 0; j < daysBeforeMonth; j++) curRow.push(-1);
        }
        curRow.push(i + 1);
        if (curRow.length === 7) {
            rows.push(curRow);
            curRow = [];
        }
    }
    if (curRow.length !== 0) {
        while (curRow.length < 7) curRow.push(-1);
        rows.push(curRow);
    }
    return rows;
}

export default function CalendarModal(props: CalendarModalProps) {
    const [pageState, setPageState] = useState(0);
    const setDateRange = useOrderStore((state) => state.setDateRange);

    const primaryColor =
        BrandingStore((s) => s.branding?.primary_color) ?? FALLBACK_PRIMARY;
    const primaryText =
        BrandingStore((s) => s.branding?.primary_text) ?? FALLBACK_PRIMARY_TEXT;

    const modalVisible =
        props.visible !== undefined
            ? props.visible
            : (props.calendarOpen ?? false);

    const closeModal = () => {
        props.setCalendarOpen?.(false);
        props.onClose?.();
    };

    const today = new Date();
    const selectedDate = useOrderStore((state) => state.startDate);

    const [viewingDate, setViewingDate] = useState(
        selectedDate ? selectedDate : today,
    );

    useEffect(() => {
        if (!modalVisible) return;
        setPageState(0);
        setViewingDate(selectedDate ?? new Date());
    }, [modalVisible, selectedDate]);

    useEffect(() => {
        if (Platform.OS !== "android" || modalVisible) return;
        void NavigationBar.setVisibilityAsync("hidden");
    }, [modalVisible]);

    const dayRows = useMemo(
        () => (pageState === 0 ? buildDayRows(viewingDate) : []),
        [pageState, viewingDate],
    );

    const setNewDay = async (day: number | null) => {
        if (day === null) {
            setViewingDate(today);
            closeModal();
            props.onLoadingChange?.(true);
            try {
                const { start, end } = localDayOrderBounds(today);
                setDateRange(start, end);
            } finally {
                props.onLoadingChange?.(false);
            }
            return;
        }

        closeModal();

        const date = setDate(viewingDate, day);
        const { start, end } = localDayOrderBounds(date);

        props.onLoadingChange?.(true);
        try {
            setDateRange(start, end);
        } finally {
            props.onLoadingChange?.(false);
        }
    };

    function dayCellStyle(cellDate: Date | null): ViewStyle {
        if (!cellDate) return {};
        const todayCell = isToday(cellDate);
        const selected =
            !!selectedDate && isSameDay(cellDate, selectedDate);
        if (todayCell) {
            return { backgroundColor: primaryColor };
        }
        if (selected) {
            return { backgroundColor: LIGHTER_BG };
        }
        return {};
    }

    function dayLabelColor(cellDate: Date): string {
        if (isToday(cellDate)) return primaryText;
        return "#FFFFFF";
    }

    let page = <></>;

    if (pageState == 0) {
        page = (
            <>
                <Pressable
                    className="mb-[20px] flex-row items-center justify-center gap-2 rounded-[12px] border border-faintWhite py-2 active:opacity-80"
                    onPress={() => setPageState(1)}
                    accessibilityRole="button"
                    accessibilityHint="Opens month and year picker"
                >
                    <Text className="text-[28px] font-bold text-white">
                        {format(viewingDate, "MMMM yyyy")}
                    </Text>
                    <NavArrowDown
                        width={22}
                        height={22}
                        color="rgba(255,255,255,0.85)"
                        strokeWidth={2}
                    />
                </Pressable>

                {selectedDate && (
                    <Pressable
                        onPress={() => void setNewDay(null)}
                        className="absolute right-[30px] top-8 h-[50px] w-[75px] justify-center rounded-[15px] bg-accent"
                    >
                        <Text className="text-center font-bold text-white">
                            Reset
                        </Text>
                    </Pressable>
                )}

                <View className="ml-auto mr-auto flex-row opacity-[.5]">
                    {(["S", "M", "T", "W", "T", "F", "S"] as const).map(
                        (label, i) => (
                            <View
                                key={i}
                                className="h-[50px] w-[50px] items-center justify-center rounded-[15px]"
                            >
                                <Text className="text-[15px] text-white">
                                    {label}
                                </Text>
                            </View>
                        ),
                    )}
                </View>

                {dayRows.map((row, rowIndex) => (
                    <View key={rowIndex} className="ml-auto mr-auto flex-row">
                        {row.map((day, dayIndex) => {
                            const cellDate =
                                day !== -1 ? setDate(viewingDate, day) : null;

                            return (
                                <TouchableOpacity
                                    key={dayIndex}
                                    activeOpacity={0.85}
                                    className="h-[50px] w-[50px] items-center justify-center rounded-[15px]"
                                    style={dayCellStyle(cellDate)}
                                    onPress={
                                        day != -1
                                            ? () => void setNewDay(day)
                                            : () => {}
                                    }
                                >
                                    {day != -1 && cellDate ? (
                                        <Text
                                            className="text-[20px] font-medium"
                                            style={{
                                                color: dayLabelColor(cellDate),
                                                fontWeight: isToday(cellDate)
                                                    ? "700"
                                                    : "500",
                                            }}
                                        >
                                            {day}
                                        </Text>
                                    ) : null}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                ))}
            </>
        );
    } else if (pageState == 1) {
        const allMonths = Array.from({ length: 12 }, (_, i) => i);
        const monthRows: number[][] = [];
        let curRow: number[] = [];
        for (let i = 0; i < allMonths.length; i++) {
            curRow.push(allMonths[i]);
            if (curRow.length === 3) {
                monthRows.push(curRow);
                curRow = [];
            }
        }

        const viewingYear = getYear(viewingDate);

        page = (
            <>
                <View className="mb-[40px] flex-row items-center justify-between">
                    <Pressable
                        className="flex-row items-center active:opacity-80"
                        onPress={() => {
                            setViewingDate(subYears(viewingDate, 1));
                        }}
                    >
                        <NavArrowLeft
                            width={24}
                            height={24}
                            color="white"
                            strokeWidth={2}
                        />
                        <Text className="text-[18px] text-white">
                            {viewingYear - 1}
                        </Text>
                    </Pressable>

                    <Text className="text-[30px] font-bold text-white">
                        {viewingYear}
                    </Text>

                    <Pressable
                        className="flex-row items-center active:opacity-80"
                        onPress={() => {
                            setViewingDate(addYears(viewingDate, 1));
                        }}
                    >
                        <Text className="text-[18px] text-white">
                            {viewingYear + 1}
                        </Text>
                        <NavArrowRight
                            width={24}
                            height={24}
                            color="white"
                            strokeWidth={2}
                        />
                    </Pressable>
                </View>

                {monthRows.map((row, rowIndex) => (
                    <View key={rowIndex} className="ml-auto mr-auto flex-row">
                        {row.map((monthIndex, colIndex) => {
                            const monthDate = new Date(
                                viewingYear,
                                monthIndex,
                                1,
                            );
                            const isCurrentMonth = isSameDay(
                                startOfMonth(monthDate),
                                startOfMonth(today),
                            );

                            return (
                                <TouchableOpacity
                                    key={colIndex}
                                    activeOpacity={0.85}
                                    className="mb-[10px] mr-[10px] w-[110px] items-start justify-center rounded-[15px] pb-[10px] pl-[15px] pt-[10px]"
                                    style={{
                                        backgroundColor: isCurrentMonth
                                            ? primaryColor
                                            : "transparent",
                                    }}
                                    onPress={() => {
                                        setViewingDate(
                                            new Date(
                                                viewingYear,
                                                monthIndex,
                                                1,
                                            ),
                                        );
                                        setPageState(0);
                                    }}
                                >
                                    <Text
                                        className="text-[18px] font-medium text-white"
                                        style={{
                                            fontWeight: isCurrentMonth
                                                ? "600"
                                                : "400",
                                            color: isCurrentMonth
                                                ? primaryText
                                                : "#FFFFFF",
                                        }}
                                    >
                                        {format(monthDate, "MMMM")}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                ))}

                <View className="h-[20px]" />
            </>
        );
    }

    const reinstateImmersiveNavBar = () => {
        if (Platform.OS !== "android") return;
        // Modal uses a separate Dialog window; insets sync can re-show the nav bar
        // even when the stack uses navigationBarHidden. Re-apply hide on the activity.
        void NavigationBar.setVisibilityAsync("hidden");
    };

    return (
        <Modal
            visible={modalVisible}
            transparent={true}
            animationType="none"
            onRequestClose={closeModal}
            onShow={reinstateImmersiveNavBar}
            {...(Platform.OS === "android"
                ? {
                      statusBarTranslucent: true,
                      navigationBarTranslucent: true,
                  }
                : {})}
        >
            <TouchableOpacity
                style={styles.dropdownOverlay}
                activeOpacity={1}
                onPress={() => {
                    setPageState(0);
                    closeModal();
                    setViewingDate(today);
                }}
            >
                <View
                    className="border-faintWhite bg-primaryBg w-1/2 gap-8 rounded-2xl border-2 p-8"
                    onStartShouldSetResponder={() => true}
                >
                    {page}
                </View>
            </TouchableOpacity>
        </Modal>
    );
}

const styles = StyleSheet.create({
    dropdownOverlay: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "rgba(0,0,0,0.3)",
    },
});
