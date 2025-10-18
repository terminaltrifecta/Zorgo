import React from "react";
import {
	Modal,
	TouchableOpacity,
	View,
	Image,
	Pressable,
	FlatList,
} from "react-native";
import { StyleSheet } from "react-native";
import { Text } from "react-native";
import { useState, useEffect } from "react";
import useOrderStore from "@zorgo/shared/store/OrderStore";
import { isSameDay } from "date-fns";

interface CalendarModalProps {
	calendarOpen: boolean;
	setCalendarOpen: (value: boolean) => void;
	setDateMonth: (value: number) => void;
	setDateDay: (value: number) => void;
	setDateYear: (value: number) => void;
	startMonth: number;
	startDay: number;
	startYear: number;
}

export default function CalendarModal(props: CalendarModalProps) {
	const ZORGO_PURPLE = "rgb(153,67,233)";
	const [pageState, setPageState] = useState(0);
	const [curMonth, setCurMonth] = useState(props.startMonth);
	const [curYear, setCurYear] = useState(props.startYear);

	const setSelectedDate = useOrderStore((state) => state.setSelectedDate);
	const selectedDate = useOrderStore((state) => state.selectedDate);

	const setNewDay = (day: number | null) => {
		
		if (day === null) {
			setSelectedDate(null);
			props.setDateMonth(curMonth);
			props.setDateDay(props.startDay);
			props.setDateYear(curYear);
			props.setCalendarOpen(false);
			return;
		}

		props.setDateMonth(curMonth);
		props.setDateDay(day);
		props.setDateYear(curYear);
		props.setCalendarOpen(false);

		const date = new Date(curYear, curMonth - 1, day);

		// if they click today, remove the date check
		if (isSameDay(date, new Date())) {
			setSelectedDate(null);
		} else {
			setSelectedDate(date);
		}
	};

	function getBackgroundColor(date: Date) {
		if (isSameDay(date, new Date())) {
			return " bg-[rgb(153,67,233)]";
		} else if (selectedDate && isSameDay(date, selectedDate)) {
			return " bg-white border-[1px] border-[rgb(153,67,233)]";
		} else {
			return "";
		}
	}

	const dayOfWeek = [
		"Sunday",
		"Monday",
		"Tuesday",
		"Wednesday",
		"Thursday",
		"Friday",
		"Saturday",
	][
		new Date(
			`${props.startYear}-${props.startMonth}-${props.startDay} 12:00:00`
		).getDay()
	];

	let page = <></>;

	const monthNames = [
		"",
		"January",
		"February",
		"March",
		"April",
		"May",
		"June",
		"July",
		"August",
		"September",
		"October",
		"November",
		"December",
	];
	// choose day
	if (pageState == 0) {
		const daysInMonth = new Date(curYear, curMonth, 0).getDate();
		const daysBeforeMonth =
			new Date(`${curYear}-${curMonth}-1 12:00:00`).getDay() % 7;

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
					className="mb-[20px]"
					onPress={() => {
						setPageState(1);
					}}
				>
					<View className="flex-row items-center">
						<Image
							className="w-[25px] h-[25px] "
							source={require("../../assets/images/back-chevron-icon.png")}
						/>
						<Text className="text-[15px] text-[rgb(75,75,100)]">
							{monthNames[curMonth]} {curYear}
						</Text>
					</View>

					{curMonth == props.startMonth ? (
						<Text className="text-[30px] font-bold text-[rgb(75,75,100)] ml-[30px]">
							{dayOfWeek}
						</Text>
					) : (
						<></>
					)}
				</Pressable>

				{selectedDate && (
					<Pressable onPress={() => setNewDay(null)} className="absolute right-[30px] top-8  w-[75px] h-[50px] rounded-[15px] bg-[rgb(153,67,233)] ">
						<Text className="font-bold  text-white text-center align-middle h-full">Reset</Text>
					</Pressable>
				)}

				<View className="flex-row ml-auto mr-auto opacity-[.5]">
					<View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
						<Text className="text-[15px] text-[rgb(75,75,100)]">S</Text>
					</View>

					<View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
						<Text className="text-[15px] text-[rgb(75,75,100)]">M</Text>
					</View>

					<View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
						<Text className="text-[15px] text-[rgb(75,75,100)]">T</Text>
					</View>

					<View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
						<Text className="text-[15px] text-[rgb(75,75,100)]">W</Text>
					</View>

					<View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
						<Text className="text-[15px] text-[rgb(75,75,100)]">T</Text>
					</View>

					<View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
						<Text className="text-[15px] text-[rgb(75,75,100)]">F</Text>
					</View>

					<View className="w-[50px] h-[50px] justify-center items-center rounded-[15px]">
						<Text className="text-[15px] text-[rgb(75,75,100)]">S</Text>
					</View>
				</View>

				{rows.map((row, rowIndex) => (
					<View key={rowIndex} className="flex-row ml-auto mr-auto">
						{row.map((day, dayIndex) => (
							<TouchableOpacity
								key={dayIndex}
								className={
									"w-[50px] h-[50px] justify-center items-center rounded-[15px]" +
									getBackgroundColor(new Date(curYear, curMonth - 1, day))
								}
								style={
									day == props.startDay &&
									curMonth == props.startMonth &&
									curYear == props.startYear
										? styles.shadow
										: {}
								}
								onPress={
									day != -1
										? () => {
												setNewDay(day);
											}
										: () => {}
								}
							>
								{day != -1 ? (
									<Text
										className={
											"text-[20px]" +
											(day == props.startDay &&
											curMonth == props.startMonth &&
											curYear == props.startYear
												? " text-white font-bold"
												: " text-[rgb(75,75,100)]")
										}
									>
										{day}
									</Text>
								) : (
									<></>
								)}
							</TouchableOpacity>
						))}
					</View>
				))}
			</>
		);
	}

	// choose month
	else if (pageState == 1) {
		const monthRows = [];
		let curRow = [];
		for (let i = 1; i < monthNames.length; i++) {
			curRow.push(monthNames[i]);
			if (curRow.length == 3) {
				monthRows.push(curRow);
				curRow = [];
			}
		}

		page = (
			<>
				<View className="mb-[40px] flex-row justify-between">
					<Pressable
						className="flex-row items-center"
						onPress={() => {
							setCurYear(curYear - 1);
						}}
					>
						<Image
							className="w-[25px] h-[25px] "
							source={require("../../assets/images/back-chevron-icon.png")}
						/>
						<Text className="text-[18px] text-[rgb(75,75,100)]">
							{curYear - 1}
						</Text>
					</Pressable>

					<Text className="text-[30px] font-bold text-[rgb(75,75,100)]">
						{curYear}
					</Text>

					<Pressable
						className="flex-row items-center"
						onPress={() => {
							setCurYear(curYear + 1);
						}}
					>
						<Text className="text-[18px] text-[rgb(75,75,100)]">
							{curYear + 1}
						</Text>
						<Image
							className="w-[25px] h-[25px] "
							source={require("../../assets/images/forward-chevron-icon.png")}
						/>
					</Pressable>
				</View>

				{monthRows.map((row, rowIndex) => (
					<View key={rowIndex} className="flex-row ml-auto mr-auto">
						{row.map((month, monthIndex) => (
							<TouchableOpacity
								key={monthIndex}
								className={
									"w-[110px] pl-[15px] justify-center items-start rounded-[15px] pb-[10px] pt-[10px] mr-[10px] mb-[10px]" +
									(rowIndex * 3 + monthIndex + 1 == props.startMonth &&
									curYear == props.startYear
										? " bg-[rgb(153,67,233)]"
										: "")
								}
								style={
									rowIndex * 3 + monthIndex + 1 == props.startMonth &&
									curYear == props.startYear
										? styles.shadow
										: {}
								}
								onPress={() => {
									setCurMonth(rowIndex * 3 + monthIndex + 1);
									setPageState(0);
								}}
							>
								<Text
									className={
										"text-[18px]" +
										(rowIndex * 3 + monthIndex + 1 == props.startMonth &&
										curYear == props.startYear
											? " text-white font-semibold"
											: " text-[rgb(75,75,100)]")
									}
								>
									{monthNames[rowIndex * 3 + monthIndex + 1]}
								</Text>
							</TouchableOpacity>
						))}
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
				}}
			>
				<TouchableOpacity style={styles.container}>{page}</TouchableOpacity>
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
	selectedDropdownItem: {
		padding: 15,
		backgroundColor: "rgba(153,67,233,0.1)",
		borderRadius: 10,
	},
	selectedDropdownItemText: {
		fontSize: 18,
		fontWeight: "700",
		color: "rgb(153,67,233)",
	},

	shadow: {
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.25,
		shadowRadius: 10,
		elevation: 10,
	},
});
