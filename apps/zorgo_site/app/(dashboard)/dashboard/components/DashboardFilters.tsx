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
	useLocationStore,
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
import { cn } from "@/lib/utils";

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
	/** Dark shell for developer metrics (backgroundBlack + light controls). */
	variant?: "default" | "developer";
}

export default function DashboardFilters({
	onDateRangeChange,
	initialStartDate,
	initialEndDate,
	variant = "default",
}: DashboardFiltersProps) {
	const devUi = variant === "developer";
	const locations = useGetLocations();
	const selectedLocation = useGetSelectedLocation();
	const setSelectedLocation = useSetSelectedLocation();
	const franchiseId = useLocationStore((s) => s.franchiseId ?? 1);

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
	}, [startDate, endDate, onDateRangeChange]);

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

	const listBtn = cn(
		"flex items-center gap-2 rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30",
		devUi
			? "border-white/20 bg-white/[0.06] text-white hover:bg-white/10"
			: "border-border bg-card text-foreground hover:bg-muted/80",
	);
	const listOpts = cn(
		"absolute z-10 mt-1 max-h-60 min-w-[180px] overflow-auto rounded-lg border py-1 shadow focus:outline-none",
		devUi
			? "bg-backgroundBlack border-white/20"
			: "bg-card border-border",
	);
	const listOptRow = (active: boolean) =>
		cn(
			"relative cursor-pointer select-none py-2 pl-9 pr-4 text-sm",
			devUi
				? active
					? "bg-white/10 text-white"
					: "text-white"
				: active
					? "bg-muted text-foreground"
					: "text-foreground",
		);
	const iconBtn = cn(
		"flex items-center justify-center h-11 w-11 rounded-lg border shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30",
		devUi
			? "border-white/20 bg-white/[0.06] text-white/80 hover:bg-white/10"
			: "border-border bg-card text-muted-foreground hover:bg-muted/80",
	);
	const dialogPanel = cn(
		"mx-auto w-full max-w-sm rounded-lg border p-5 shadow-md",
		devUi
			? "bg-backgroundBlack border-white/20 text-white"
			: "bg-card border-border",
	);
	const dateInput = cn(
		"w-full h-9 rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30",
		devUi
			? "border-white/20 bg-white/[0.06] text-white"
			: "border-border bg-background text-foreground",
	);
	const labelCls = devUi ? "text-white" : "text-foreground";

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
								franchise_id: franchiseId,
							});
						} else {
							const loc = locations.find((l) => l.location_id === id);
							if (loc) setSelectedLocation(loc);
						}
					}}
				>
					<div className="relative">
						<ListboxButton className={listBtn}>
							<span className="truncate max-w-[120px] sm:max-w-[180px] md:max-w-[220px]">
								{locationDisplayName}
							</span>
							<NavArrowDown
								className={cn(
									"h-4 w-4 shrink-0",
									devUi ? "text-white/60" : "text-muted-foreground",
								)}
							/>
						</ListboxButton>
						<ListboxOptions className={listOpts}>
							<ListboxOption
								value={0}
								className={({ active }) => listOptRow(active)}
							>
								{({ selected }) => (
									<>
										<span className={selected ? "font-semibold" : "font-normal"}>
											All Locations
										</span>
										{selected && (
											<span
												className={cn(
													"absolute inset-y-0 left-0 flex items-center pl-2",
													devUi ? "text-white" : "text-primary",
												)}
											>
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
									className={({ active }) => listOptRow(active)}
								>
									{({ selected }) => (
										<>
											<span className={selected ? "font-semibold" : "font-normal"}>
												{loc.name}
											</span>
										{selected && (
											<span
												className={cn(
													"absolute inset-y-0 left-0 flex items-center pl-2",
													devUi ? "text-white" : "text-primary",
												)}
											>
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
						<ListboxButton className={listBtn}>
							<span>{activePresetLabel}</span>
							<NavArrowDown
								className={cn(
									"h-4 w-4 shrink-0",
									devUi ? "text-white/60" : "text-muted-foreground",
								)}
							/>
						</ListboxButton>
						<ListboxOptions
							className={cn(
								"absolute z-10 mt-1 min-w-[150px] overflow-auto rounded-lg border py-1 shadow focus:outline-none",
								devUi
									? "bg-backgroundBlack border-white/20"
									: "bg-card border-border",
							)}
						>
							{TIME_PRESETS.map((preset) => (
								<ListboxOption
									key={preset.key}
									value={preset.key}
									className={({ active }) => listOptRow(active)}
								>
									{({ selected }) => (
										<>
											<span className={selected ? "font-semibold" : "font-normal"}>
												{preset.label}
											</span>
											{selected && (
												<span
													className={cn(
														"absolute inset-y-0 left-0 flex items-center pl-2",
														devUi ? "text-white" : "text-primary",
													)}
												>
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
					className={iconBtn}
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
				<DialogBackdrop className="fixed inset-0 bg-black/40" />
				<div className="fixed inset-0 flex items-center justify-center p-4">
					<DialogPanel className={dialogPanel}>
						<HDialogTitle
							className={cn("text-base font-semibold mb-3", labelCls)}
						>
							Custom date range
						</HDialogTitle>
						<div className="space-y-3">
							<div>
								<label
									className={cn("block text-sm font-medium mb-1", labelCls)}
								>
									Start date
								</label>
								<input
									type="date"
									value={customStart}
									onChange={(e) => {
										setCustomStart(e.target.value);
										setCustomError("");
									}}
									className={dateInput}
									aria-label="Custom start date"
								/>
							</div>
							<div>
								<label
									className={cn("block text-sm font-medium mb-1", labelCls)}
								>
									End date
								</label>
								<input
									type="date"
									value={customEnd}
									onChange={(e) => {
										setCustomEnd(e.target.value);
										setCustomError("");
									}}
									className={dateInput}
									aria-label="Custom end date"
								/>
							</div>
							{customError && (
								<p className="text-sm text-destructive">{customError}</p>
							)}
							<button
								onClick={handleApplyCustomRange}
								className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-primary/50"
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
