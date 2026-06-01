import { View, Text, Pressable } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import {
	useOrderFilters,
	FILTER_STATUS_LABELS,
	type FilterStatus,
} from "../../hooks/useOrderFilters";
import { format, isToday } from "date-fns";
import { twMerge } from "tailwind-merge";
import { CalendarMinus } from "iconoir-react-native";

const ALL_STATUSES: FilterStatus[] = ["active", "completed", "voided", "refunded"];

export default function OrderFilterModal() {
	const { statuses, selectedDate, setStatuses } = useOrderFilters();
	const openModal = useModalStore((s) => s.openModal);

	const isViewingPast = selectedDate !== null && !isToday(selectedDate);
	const availableStatuses = isViewingPast
		? ALL_STATUSES.filter((s) => s !== "active")
		: ALL_STATUSES;

	const toggleStatus = (status: FilterStatus) => {
		if (statuses.includes(status)) {
			const next = statuses.filter((s) => s !== status);
			if (next.length > 0) setStatuses(next);
		} else {
			setStatuses([...statuses, status]);
		}
	};

	const dateLabel =
		selectedDate === null || isToday(selectedDate)
			? "Today"
			: format(selectedDate, "MM/dd/yyyy");

	return (
		<View className="p-5 gap-6" style={{ minWidth: 340 }}>
			{/* Status */}
			<View className="gap-3">
				<View>
					<Text className="text-white text-sm font-bold opacity-50 uppercase tracking-widest">
						Status
					</Text>
					<Text className="text-white text-sm opacity-40 mt-0.5">
						Select which statuses to display
					</Text>
				</View>
				<View className="flex-row flex-wrap gap-2">
					{availableStatuses.map((status) => {
						const selected = statuses.includes(status);
						return (
							<Pressable
								key={status}
								onPress={() => toggleStatus(status)}
								className={twMerge(
									"px-4 py-2 rounded-xl border-2",
									selected ? "bg-primary border-primary" : "border-faintWhite",
								)}>
								<Text
									className={twMerge(
										"font-semibold text-base text-white",
										!selected && "opacity-50",
									)}>
									{FILTER_STATUS_LABELS[status]}
								</Text>
							</Pressable>
						);
					})}
				</View>
			</View>

			{/* Date */}
			<View className="gap-3">
				<View>
					<Text className="text-white text-sm font-bold opacity-50 uppercase tracking-widest">
						Date
					</Text>
					<Text className="text-white text-sm opacity-40 mt-0.5">
						Select a calendar day to view
					</Text>
				</View>
				<Pressable
					onPress={() =>
						openModal({ type: "ORDER_FILTER_CALENDAR", props: {}, displayStyle: "dialog" })
					}
					className="flex-row items-center gap-2 px-4 py-3 rounded-xl border-2 border-faintWhite self-start">
					<CalendarMinus width={18} height={18} color="white" strokeWidth={2} />
					<Text className="text-white font-semibold text-base">{dateLabel}</Text>
				</Pressable>
			</View>
		</View>
	);
}
