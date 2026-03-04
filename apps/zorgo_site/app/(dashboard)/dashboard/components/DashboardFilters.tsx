"use client";

import { useEffect, useState } from "react";
import {
	Listbox,
	ListboxButton,
	ListboxOption,
	ListboxOptions,
	Dialog as HeadlessDialog,
	DialogBackdrop,
	DialogPanel,
	DialogTitle as HDialogTitle,
} from "@headlessui/react";
import { Calendar, NavArrowDown, Check } from "iconoir-react";
import {
	useGetSelectedLocation,
	useGetLocations,
	useSetSelectedLocation,
} from "@zorgo/universal/store/LocationStore";
import {
	format,
	startOfDay,
	endOfDay,
	startOfWeek,
	endOfWeek,
	startOfMonth,
	endOfMonth,
	startOfYear,
	endOfYear,
	addYears,
	isEqual,
} from "date-fns";
import { OrderStore } from "@zorgo/universal";

const TIME_PRESETS = [
	{ key: "today", label: "Today" },
	{ key: "week", label: "This Week" },
	{ key: "month", label: "This Month" },
	{ key: "year", label: "This Year" },
	{ key: "allTime", label: "All Time" },
] as const;

type PresetKey = (typeof TIME_PRESETS)[number]["key"];

function toDateInputValue(d: Date) {
	return format(d, "yyyy-MM-dd");
}

function parseDateInputValue(v: string) {
	if (!v) return null;
	const d = new Date(`${v}T00:00:00`);
	return Number.isNaN(d.getTime()) ? null : d;
}

interface DashboardFiltersProps {
	onDateRangeChange: (start: Date, end: Date) => void;
	initialStartDate: Date;
	initialEndDate: Date;
}

export default function DashboardFilters({
	onDateRangeChange,
	initialStartDate,
	initialEndDate,
}: DashboardFiltersProps) {
	const locations = useGetLocations();
	const selectedLocation = useGetSelectedLocation();
	const setSelectedLocation = useSetSelectedLocation();

	const [startDate, setStartDate] = useState<Date>(initialStartDate);
	const [endDate, setEndDate] = useState<Date>(initialEndDate);
	const [customStart, setCustomStart] = useState(() =>
		toDateInputValue(initialStartDate)
	);
	const [customEnd, setCustomEnd] = useState(() =>
		toDateInputValue(initialEndDate)
	);
	const [customError, setCustomError] = useState("");
	const [calendarOpen, setCalendarOpen] = useState(false);

	const now = new Date();
	const presetRanges: Record<PresetKey, { start: Date; end: Date }> = {
		today: { start: startOfDay(now), end: endOfDay(now) },
		week: { start: startOfWeek(now), end: endOfWeek(now) },
		month: { start: startOfMonth(now), end: endOfMonth(now) },
		year: { start: startOfYear(now), end: endOfYear(now) },
		allTime: {
			start: startOfYear(new Date(0)),
			end: endOfYear(addYears(now, 100)),
		},
	};

	const isSelectedRange = (start: Date, end: Date) =>
		isEqual(startDate, start) && isEqual(endDate, end);

	const activePresetKey: PresetKey | "custom" =
		TIME_PRESETS.find((p) =>
			isSelectedRange(presetRanges[p.key].start, presetRanges[p.key].end)
		)?.key ?? "custom";

	const activePresetLabel =
		TIME_PRESETS.find((p) => p.key === activePresetKey)?.label ?? "Custom";

	const locationDisplayName =
		selectedLocation?.location_id === 0
			? "All Locations"
			: (selectedLocation?.name ?? "All Locations");

	useEffect(() => {
		onDateRangeChange(startDate, endDate);
	}, [startDate, endDate]);

	useEffect(() => {
		setCustomStart(toDateInputValue(startDate));
		setCustomEnd(toDateInputValue(endDate));

		OrderStore.getState().setDateRange(startDate, endDate);
		setCustomError("");
	}, [startDate, endDate]);

	const handleApplyCustomRange = () => {
		const s = parseDateInputValue(customStart);
		const e = parseDateInputValue(customEnd);
		if (!s || !e) {
			setCustomError("Please pick both a start and end date.");
			return;
		}
		if (s.getTime() > e.getTime()) {
			setCustomError("Start date must be before (or equal to) end date.");
			return;
		}
		setStartDate(startOfDay(s));
		setEndDate(endOfDay(e));
		setCustomError("");
		setCalendarOpen(false);
	};

	return (
		<>
			<div className="flex items-center gap-3 mb-4">
				{/* Location dropdown */}
				<Listbox
					defaultValue={selectedLocation?.location_id ?? 0}
					onChange={(id: number) => {
						if (id === 0) {
							setSelectedLocation({
								location_id: 0,
								name: "All Locations",
								franchise_id: 1,
							});
						} else {
							const loc = locations.find((l) => l.location_id === id);
							if (loc) setSelectedLocation(loc);
						}
					}}
				>
					<div className="relative">
						<ListboxButton className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#6636bf]/30">
							<span className="truncate max-w-[140px]">
								{locationDisplayName}
							</span>
							<NavArrowDown className="h-4 w-4 text-gray-400 shrink-0" />
						</ListboxButton>
						<ListboxOptions className="absolute z-10 mt-1 max-h-60 min-w-[180px] overflow-auto rounded-xl bg-white py-1 shadow-lg ring-1 ring-black/5 focus:outline-none">
							<ListboxOption
								value={0}
								className={({ active }) =>
									`relative cursor-pointer select-none py-2 pl-9 pr-4 text-sm ${active ? "bg-gray-50 text-gray-900" : "text-gray-700"}`
								}
							>
								{({ selected }) => (
									<>
										<span className={selected ? "font-semibold" : "font-normal"}>
											All Locations
										</span>
										{selected && (
											<span className="absolute inset-y-0 left-0 flex items-center pl-2 text-[#6636bf]">
												<Check className="h-4 w-4" />
											</span>
										)}
									</>
								)}
							</ListboxOption>
							{locations.map((loc) => (
								<ListboxOption
									key={loc.location_id}
									value={loc.location_id}
									className={({ active }) =>
										`relative cursor-pointer select-none py-2 pl-9 pr-4 text-sm ${active ? "bg-gray-50 text-gray-900" : "text-gray-700"}`
									}
								>
									{({ selected }) => (
										<>
											<span className={selected ? "font-semibold" : "font-normal"}>
												{loc.name}
											</span>
											{selected && (
												<span className="absolute inset-y-0 left-0 flex items-center pl-2 text-[#6636bf]">
													<Check className="h-4 w-4" />
												</span>
											)}
										</>
									)}
								</ListboxOption>
							))}
						</ListboxOptions>
					</div>
				</Listbox>

				{/* Time preset dropdown */}
				<Listbox
					defaultValue={activePresetKey === "custom" ? undefined : activePresetKey}
					onChange={(key: PresetKey) => {
						const range = presetRanges[key];
						setStartDate(range.start);
						setEndDate(range.end);
					}}
				>
					<div className="relative">
						<ListboxButton className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#6636bf]/30">
							<span>{activePresetLabel}</span>
							<NavArrowDown className="h-4 w-4 text-gray-400 shrink-0" />
						</ListboxButton>
						<ListboxOptions className="absolute z-10 mt-1 min-w-[150px] overflow-auto rounded-xl bg-white py-1 shadow-lg ring-1 ring-black/5 focus:outline-none">
							{TIME_PRESETS.map((preset) => (
								<ListboxOption
									key={preset.key}
									value={preset.key}
									className={({ active }) =>
										`relative cursor-pointer select-none py-2 pl-9 pr-4 text-sm ${active ? "bg-gray-50 text-gray-900" : "text-gray-700"}`
									}
								>
									{({ selected }) => (
										<>
											<span className={selected ? "font-semibold" : "font-normal"}>
												{preset.label}
											</span>
											{selected && (
												<span className="absolute inset-y-0 left-0 flex items-center pl-2 text-[#6636bf]">
													<Check className="h-4 w-4" />
												</span>
											)}
										</>
									)}
								</ListboxOption>
							))}
						</ListboxOptions>
					</div>
				</Listbox>

				{/* Calendar icon for custom date range */}
				<button
					onClick={() => setCalendarOpen(true)}
					className="flex items-center justify-center h-9 w-9 rounded-lg border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#6636bf]/30"
					aria-label="Custom date range"
				>
					<Calendar className="h-[18px] w-[18px]" />
				</button>
			</div>

			{/* Custom date range modal */}
			<HeadlessDialog
				open={calendarOpen}
				onClose={() => setCalendarOpen(false)}
				className="relative z-50"
			>
				<DialogBackdrop className="fixed inset-0 bg-black/30" />
				<div className="fixed inset-0 flex items-center justify-center p-4">
					<DialogPanel className="mx-auto w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
						<HDialogTitle className="text-lg font-semibold text-gray-900 mb-4">
							Custom Date Range
						</HDialogTitle>
						<div className="space-y-4">
							<div>
								<label className="block text-sm font-medium text-gray-700 mb-1">
									Start Date
								</label>
								<input
									type="date"
									value={customStart}
									onChange={(e) => {
										setCustomStart(e.target.value);
										setCustomError("");
									}}
									className="w-full h-10 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#6636bf]/30"
									aria-label="Custom start date"
								/>
							</div>
							<div>
								<label className="block text-sm font-medium text-gray-700 mb-1">
									End Date
								</label>
								<input
									type="date"
									value={customEnd}
									onChange={(e) => {
										setCustomEnd(e.target.value);
										setCustomError("");
									}}
									className="w-full h-10 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#6636bf]/30"
									aria-label="Custom end date"
								/>
							</div>
							{customError && (
								<p className="text-sm text-red-500">{customError}</p>
							)}
							<button
								onClick={handleApplyCustomRange}
								className="w-full rounded-lg bg-[#6636bf] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#5529a6] focus:outline-none focus:ring-2 focus:ring-[#6636bf]/50"
							>
								Apply
							</button>
						</div>
					</DialogPanel>
				</div>
			</HeadlessDialog>
		</>
	);
}
