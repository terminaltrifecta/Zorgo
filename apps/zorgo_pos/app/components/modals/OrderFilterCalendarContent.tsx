import { useEffect, useMemo, useState } from "react";
import {
	TouchableOpacity,
	View,
	Pressable,
} from "react-native";
import { Text } from "react-native";
import BrandingStore from "@zorgo/universal/store/BrandingStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { useOrderFilters } from "../../hooks/useOrderFilters";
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

const FALLBACK_PRIMARY = "#9943E9";
const FALLBACK_PRIMARY_TEXT = "#FFFFFF";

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

export default function OrderFilterCalendarContent() {
	const [pageState, setPageState] = useState(0);
	const goBack = useModalStore((s) => s.goBack);
	const selectedDate = useOrderFilters((s) => s.selectedDate);
	const setSelectedDate = useOrderFilters((s) => s.setSelectedDate);

	const primaryColor =
		BrandingStore((s) => s.branding?.primary_color) ?? FALLBACK_PRIMARY;
	const primaryText =
		BrandingStore((s) => s.branding?.primary_text) ?? FALLBACK_PRIMARY_TEXT;

	const today = new Date();
	const [viewingDate, setViewingDate] = useState(selectedDate ?? today);

	useEffect(() => {
		setPageState(0);
		setViewingDate(selectedDate ?? new Date());
	}, [selectedDate]);

	const dayRows = useMemo(
		() => (pageState === 0 ? buildDayRows(viewingDate) : []),
		[pageState, viewingDate],
	);

	const handleSelectDay = (day: number | null) => {
		if (day === null) {
			setSelectedDate(null);
		} else {
			const date = setDate(viewingDate, day);
			setSelectedDate(date);
		}
		goBack();
	};

	function dayCellStyle(cellDate: Date | null): object {
		if (!cellDate) return {};
		if (isToday(cellDate)) return { backgroundColor: primaryColor };
		if (selectedDate && isSameDay(cellDate, selectedDate))
			return { backgroundColor: "#44444E" };
		return {};
	}

	function dayLabelColor(cellDate: Date): string {
		return isToday(cellDate) ? primaryText : "#FFFFFF";
	}

	if (pageState === 1) {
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

		return (
			<View className="p-8 gap-8">
				<View className="flex-row items-center justify-between">
					<Pressable
						className="flex-row items-center active:opacity-80"
						onPress={() => setViewingDate(subYears(viewingDate, 1))}>
						<NavArrowLeft width={24} height={24} color="white" strokeWidth={2} />
						<Text className="text-lg text-white">{viewingYear - 1}</Text>
					</Pressable>

					<Text className="text-3xl font-bold text-white">{viewingYear}</Text>

					<Pressable
						className="flex-row items-center active:opacity-80"
						onPress={() => setViewingDate(addYears(viewingDate, 1))}>
						<Text className="text-lg text-white">{viewingYear + 1}</Text>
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
							const monthDate = new Date(viewingYear, monthIndex, 1);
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
										backgroundColor: isCurrentMonth ? primaryColor : "transparent",
									}}
									onPress={() => {
										setViewingDate(new Date(viewingYear, monthIndex, 1));
										setPageState(0);
									}}>
									<Text
										className="text-lg text-white"
										style={{
											fontWeight: isCurrentMonth ? "600" : "400",
											color: isCurrentMonth ? primaryText : "#FFFFFF",
										}}>
										{format(monthDate, "MMMM")}
									</Text>
								</TouchableOpacity>
							);
						})}
					</View>
				))}
				<View className="h-5" />
			</View>
		);
	}

	return (
		<View className="p-8 gap-8">
			{/* Month/year header */}
			<View className="relative items-center">
				<Pressable
					className="flex-row items-center justify-center gap-2 rounded-xl border border-faintWhite py-2 px-4 active:opacity-80"
					onPress={() => setPageState(1)}>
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
						onPress={() => handleSelectDay(null)}
						className="absolute right-0 top-0 h-[50px] w-[75px] justify-center rounded-[15px] bg-accent">
						<Text className="text-center font-bold text-white">Reset</Text>
					</Pressable>
				)}
			</View>

			{/* Day-of-week labels */}
			<View className="ml-auto mr-auto flex-row opacity-50">
				{(["S", "M", "T", "W", "T", "F", "S"] as const).map((label, i) => (
					<View
						key={i}
						className="h-[50px] w-[50px] items-center justify-center rounded-[15px]">
						<Text className="text-[15px] text-white">{label}</Text>
					</View>
				))}
			</View>

			{/* Day grid */}
			{dayRows.map((row, rowIndex) => (
				<View key={rowIndex} className="ml-auto mr-auto flex-row">
					{row.map((day, dayIndex) => {
						const cellDate = day !== -1 ? setDate(viewingDate, day) : null;
						return (
							<TouchableOpacity
								key={dayIndex}
								activeOpacity={0.85}
								className="h-[50px] w-[50px] items-center justify-center rounded-[15px]"
								style={dayCellStyle(cellDate)}
								onPress={day !== -1 ? () => handleSelectDay(day) : undefined}>
								{day !== -1 && cellDate ? (
									<Text
										className="text-[20px]"
										style={{
											color: dayLabelColor(cellDate),
											fontWeight: isToday(cellDate) ? "700" : "500",
										}}>
										{day}
									</Text>
								) : null}
							</TouchableOpacity>
						);
					})}
				</View>
			))}
		</View>
	);
}
