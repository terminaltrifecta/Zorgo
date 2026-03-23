import React from "react";
import { Modal, TouchableOpacity, View, Image, Pressable } from "react-native";
import { StyleSheet } from "react-native";
import { Text } from "react-native";
import { useState } from "react";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { LocationStore } from "@zorgo/universal";
import {
    format,
    isSameDay,
    isToday,
    startOfDay,
    endOfDay,
    startOfMonth,
    getDaysInMonth,
    getDay,
    setDate,
    addYears,
    subYears,
    getYear,
} from "date-fns";
import { NavArrowLeft, NavArrowRight } from "iconoir-react-native";
import { twMerge } from "tailwind-merge";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

export type CalendarModalProps = {
    calendarOpen: boolean;
    setCalendarOpen: (value: boolean) => void;
    onLoadingChange?: (loading: boolean) => void;
};

export default function CalendarModal(props: CalendarModalProps) {
    const [pageState, setPageState] = useState(0);
    const fetchOrders = useOrderStore((state) => state.fetchOrders);
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    const today = new Date();
    const selectedDate = useOrderStore((state) => state.startDate);

    // Track which month/year we're viewing in the calendar
    const [viewingDate, setViewingDate] = useState(
        selectedDate ? selectedDate : today,
    );

    const setNewDay = async (day: number | null) => {
        if (day === null) {
            setViewingDate(today);
            props.setCalendarOpen(false);
            const storeApi = useOrderStore as any;
            props.onLoadingChange?.(true);
            storeApi.setState({ startDate: null, endDate: null });
            try {
                const locationId =
                    LocationStore.getState().selectedLocation?.location_id;
                if (locationId != null) await fetchOrders(locationId);
            } finally {
                props.onLoadingChange?.(false);
            }
            return;
        }

        props.setCalendarOpen(false);

        const date = setDate(viewingDate, day);

        const nextRange = isSameDay(date, today)
            ? { start: null as Date | null, end: null as Date | null }
            : { start: startOfDay(date), end: endOfDay(date) };

        const storeApi = useOrderStore as any;
        props.onLoadingChange?.(true);
        storeApi.setState({
            startDate: nextRange.start,
            endDate: nextRange.end,
        });
        try {
            const locationId =
                LocationStore.getState().selectedLocation?.location_id;
            if (locationId != null) await fetchOrders(locationId);
        } finally {
            props.onLoadingChange?.(false);
        }
    };

    function isSelectedDay(date: Date) {
        return selectedDate ? isSameDay(date, selectedDate) : false;
    }

    let page = <></>;
    // choose day
    if (pageState == 0) {
        const monthStart = startOfMonth(viewingDate);
        const daysInMonth = getDaysInMonth(viewingDate);
        const daysBeforeMonth = getDay(monthStart); // 0 = Sunday, 1 = Monday, etc.

        const rows = [];

        let curRow = [];
        for (let i = 0; i < daysInMonth; i++) {
            if (i == 0) {
                for (let j = 0; j < daysBeforeMonth; j++) curRow.push(-1);
            }
            curRow.push(i + 1);
            if (curRow.length == 7) {
                rows.push(curRow);
                curRow = [];
            }
        }
        if (curRow.length != 0) {
            while (curRow.length < 7) curRow.push(-1);
            rows.push(curRow);
        }

        page = (
            <>
                <Pressable
                    className="mb-[20px] flex-row items-center"
                    onPress={() => {
                        setPageState(1);
                    }}
                >
                    <View className="flex-row items-center">
                        <NavArrowLeft
                            width={24}
                            height={24}
                            color="white"
                            strokeWidth={2}
                        />
                    </View>

                    <Text className="text-[30px] font-bold text-white ml-[30px]">
                        {format(viewingDate, "MMMM yyyy")}
                    </Text>
                </Pressable>

                {selectedDate && (
                    <Pressable
                        onPress={() => void setNewDay(null)}
                        className="absolute right-[30px] top-8  w-[75px] h-[50px] rounded-[15px] bg-accent justify-center"
                    >
                        <Text className="font-bold text-white text-center">
                            Reset
                        </Text>
                    </Pressable>
                )}

                <View className="flex-row ml-auto mr-auto opacity-[.5]">
                    <View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
                        <Text className="text-[15px] text-white">S</Text>
                    </View>

                    <View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
                        <Text className="text-[15px] text-white">M</Text>
                    </View>

                    <View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
                        <Text className="text-[15px] text-white">T</Text>
                    </View>

                    <View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
                        <Text className="text-[15px] text-white">W</Text>
                    </View>

                    <View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
                        <Text className="text-[15px] text-white">T</Text>
                    </View>

                    <View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
                        <Text className="text-[15px] text-white">F</Text>
                    </View>

                    <View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
                        <Text className="text-[15px] text-white">S</Text>
                    </View>
                </View>

                {rows.map((row, rowIndex) => (
                    <View key={rowIndex} className="flex-row ml-auto mr-auto">
                        {row.map((day, dayIndex) => {
                            const cellDate =
                                day !== -1 ? setDate(viewingDate, day) : null;
                            const isTodayCell = cellDate
                                ? isToday(cellDate)
                                : false;

                            return (
                                <TouchableOpacity
                                    key={dayIndex}
                                    className={twMerge(
                                        "w-[50px] h-[50px] justify-center items-center rounded-[15px]",
                                        cellDate &&
                                            !isTodayCell &&
                                            isSelectedDay(cellDate)
                                            ? "bg-lighterBg"
                                            : "",
                                    )}
                                    style={[
                                        isTodayCell ? styles.shadow : {},
                                        isTodayCell
                                            ? { backgroundColor: primaryColor }
                                            : {},
                                    ]}
                                    onPress={
                                        day != -1
                                            ? () => void setNewDay(day)
                                            : () => {}
                                    }
                                >
                                    {day != -1 ? (
                                        <Text
                                            className={twMerge(
                                                "text-[20px]",
                                                isTodayCell
                                                    ? "font-bold"
                                                    : "text-white",
                                            )}
                                            style={
                                                isTodayCell
                                                    ? { color: primaryText }
                                                    : undefined
                                            }
                                        >
                                            {day}
                                        </Text>
                                    ) : (
                                        <></>
                                    )}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                ))}
            </>
        );
    }

    // choose month
    else if (pageState == 1) {
        // Create all 12 months (0-11)
        const allMonths = Array.from({ length: 12 }, (_, i) => i);
        const monthRows = [];
        let curRow = [];
        for (let i = 0; i < allMonths.length; i++) {
            curRow.push(allMonths[i]);
            if (curRow.length == 3) {
                monthRows.push(curRow);
                curRow = [];
            }
        }

        const viewingYear = getYear(viewingDate);

        page = (
            <>
                <View className="mb-[40px] flex-row justify-between">
                    <Pressable
                        className="flex-row items-center"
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
                        className="flex-row items-center"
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
                    <View key={rowIndex} className="flex-row ml-auto mr-auto">
                        {row.map((monthIndex, colIndex) => {
                            // Create a date for this month in the viewing year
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
                                    className={twMerge(
                                        "w-[110px] pl-[15px] justify-center items-start rounded-[15px] pb-[10px] pt-[10px] mr-[10px] mb-[10px]",
                                    )}
                                    style={[
                                        isCurrentMonth ? styles.shadow : {},
                                        isCurrentMonth
                                            ? { backgroundColor: primaryColor }
                                            : {},
                                    ]}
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
                                        className={twMerge(
                                            "text-[18px]",
                                            isCurrentMonth
                                                ? "font-semibold"
                                                : "text-white",
                                        )}
                                        style={
                                            isCurrentMonth
                                                ? { color: primaryText }
                                                : undefined
                                        }
                                    >
                                        {format(monthDate, "MMMM")}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                ))}

                <View className="h-[20px]"></View>
            </>
        );
    }

    return (
        <Modal
            visible={props.calendarOpen}
            transparent={true}
            animationType="none"
            onRequestClose={() => props.setCalendarOpen(false)}
        >
            <TouchableOpacity
                style={styles.dropdownOverlay}
                activeOpacity={1}
                onPress={() => {
                    setPageState(0);
                    props.setCalendarOpen(false);
                    setViewingDate(today);
                }}
            >
                <TouchableOpacity className="bg-primaryBg rounded-2xl p-8 border-2 border-faintWhite w-1/2 gap-8">
                    {page}
                </TouchableOpacity>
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
    container: {
        backgroundColor: "white",
        borderRadius: 20,
        padding: 20,
        width: 500,
        margin: "auto",
        elevation: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
    },
    dropdownItem: {
        padding: 15,
        borderBottomColor: "rgba(0,0,0,0.1)",
    },
    dropdownItemText: {
        fontSize: 18,
        fontWeight: "500",
    },
    shadow: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
        elevation: 10,
    },
});
