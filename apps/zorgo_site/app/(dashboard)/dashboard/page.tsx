"use client";

import { useEffect, useRef, useState } from "react";
import PerformanceDataStore, {
	fetchData,
	useGetActiveRequests,
	useGetCardConfigs,
} from "@/stores/MetricStore";
import Chart from "./MetricGraph";
import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	useGetSelectedLocation,
	useGetLocations,
	useSetSelectedLocation,
} from "@zorgo/universal/store/LocationStore";
import useLocationStore from "@zorgo/universal/store/LocationStore";

import MetricListCard from "./MetricListSummary";
import { MetricRequest } from "@zorgo/universal/interfaces";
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
import { useGetMetricData } from "./MetricHooks";
import { MetricUIData } from "@zorgo/universal/interfaces";
import List from "./MetricList";

import MetricGraphSummary from "./MetricGraphSummary";

import { useGetAvailableMetrics } from "@/stores/MetricStore";
import { CardConfig } from "@zorgo/universal/interfaces";
import { cn } from "@/lib/utils";

type GraphCardConfig = Extract<CardConfig, { type: "graph" }>;

function MetricGraphCard({
	card,
	selected,
	onSelect,
}: {
	card: GraphCardConfig;
	selected: boolean;
	onSelect: () => void;
}) {
	const data = useGetMetricData(card.metricId) as MetricUIData;
	return (
		<MetricGraphSummary
			title={card.title}
			data={data}
			propertyIndex={card.propertyIndex}
			selectedStatProperty={card.stat}
			selected={selected}
			onClick={onSelect}
		/>
	);
}

function MetricListCardWrapper({
	card,
	selected,
	onSelect,
}: {
	card: CardConfig;
	selected: boolean;
	onSelect: () => void;
}) {
	const data = useGetMetricData(card.metricId) as MetricUIData;
	return <MetricListCard data={data} selected={selected} onClick={onSelect} />;
}
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";

function useIsMobile(breakpoint = 768) {
	const [isMobile, setIsMobile] = useState(false);

	useEffect(() => {
		const mediaQuery = window.matchMedia(`(max-width: ${breakpoint}px)`);
		const handler = (event: MediaQueryListEvent) => setIsMobile(event.matches);

		setIsMobile(mediaQuery.matches);
		mediaQuery.addEventListener("change", handler);
		return () => mediaQuery.removeEventListener("change", handler);
	}, [breakpoint]);

	return isMobile;
}

function toDateInputValue(d: Date) {
	// Convert to local YYYY-MM-DD for <input type="date">
	return format(d, "yyyy-MM-dd");
}

function parseDateInputValue(v: string) {
	// Interpret as local date (no timezone suffix) so startOfDay/endOfDay behave as expected.
	// Returns null if invalid/empty.
	if (!v) return null;
	const d = new Date(`${v}T00:00:00`);
	return Number.isNaN(d.getTime()) ? null : d;
}

export default function DashboardPage() {
	const chartContainerRef = useRef<HTMLDivElement | null>(null);

	// === location bullshit that should be its own component ===
	const locations = useGetLocations();
	const selectedLocation = useGetSelectedLocation();
	const setSelectedLocation = useSetSelectedLocation();

	useEffect(() => {
		useLocationStore.getState().initialize();
	}, []);

	// === selected date n time ===
	const [startDate, setStartDate] = useState<Date>(new Date("2025-01-01"));
	const [endDate, setEndDate] = useState<Date>(new Date("2025-12-31"));
	const [customStart, setCustomStart] = useState<string>(() =>
		toDateInputValue(new Date("2025-01-01"))
	);
	const [customEnd, setCustomEnd] = useState<string>(() =>
		toDateInputValue(new Date("2025-12-31"))
	);
	const [customError, setCustomError] = useState<string>("");

	const now = new Date();
	const presetRanges = {
		today: { start: startOfDay(now), end: endOfDay(now) },
		week: { start: startOfWeek(now), end: endOfWeek(now) },
		month: { start: startOfMonth(now), end: endOfMonth(now) },
		year: { start: startOfYear(now), end: endOfYear(now) },
		allTime: {
			start: startOfYear(new Date(0)),
			end: endOfYear(addYears(now, 100)),
		},
	} as const;

	const isSelectedRange = (start: Date, end: Date) =>
		isEqual(startDate, start) && isEqual(endDate, end);

	// === metrics and its data ===
	const availableMetrics = useGetAvailableMetrics();
	const [selectedCard, setSelectedCard] = useState<number>(1);
	const [isModalOpen, setIsModalOpen] = useState(false);
	const isMobile = useIsMobile();
	const cardConfigs = useGetCardConfigs();
	const selectedMetricId =
		(cardConfigs.find((c) => c.id === selectedCard) ?? cardConfigs[0])
			?.metricId ?? 1;
	const selectedCardConfig = cardConfigs.find((c) => c.id === selectedCard);
	const metricData = useGetMetricData(selectedMetricId) as MetricUIData;

	useEffect(() => {
		// Measure the *actual* chart container width and pass it to MetricStore
		// so bucket density matches what is rendered (not full window width).
		const el = chartContainerRef.current;
		if (!el || typeof ResizeObserver === "undefined") return;

		const ro = new ResizeObserver((entries) => {
			const w = Math.floor(entries[0]?.contentRect?.width ?? 0);
			if (!w) return;
			PerformanceDataStore.getState().setWindowWidth(w);
		});

		ro.observe(el);
		return () => ro.disconnect();
	}, [isMobile]);

	useEffect(() => {
		const requests: MetricRequest[] = [];
		for (const metric of availableMetrics) {
			requests.push({
				franchiseId: 1,
				locationId:
					selectedLocation?.location_id === 0
						? []
						: [selectedLocation?.location_id!],
				metricId: metric.metricId,
				startDate: startDate.toISOString(),
				endDate: endDate.toISOString(),
			});
		}
		fetchData(requests);
	}, [availableMetrics, selectedLocation, startDate, endDate]);

	// Keep custom input fields in sync when presets (or other state changes) update the range.
	useEffect(() => {
		setCustomStart(toDateInputValue(startDate));
		setCustomEnd(toDateInputValue(endDate));
		setCustomError("");
	}, [startDate, endDate]);

	useEffect(() => {
		if (!isMobile) {
			setIsModalOpen(false);
		}
	}, [isMobile]);

	const handleCardSelect = (cardId: number) => {
		setSelectedCard(cardId);
		if (isMobile) {
			setIsModalOpen(true);
		}
	};

	return (
		<>
			<div className="flex flex-col min-h-screen bg-background">
				<header className="border-b bg-card/50 backdrop-blur-sm">
					<div className="p-6">
						<h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
					</div>
				</header>

				<main className="flex-1 p-6">
					<div className="flex flex-row flex-wrap gap-2 justify-left mb-4 items-center">
						<Select
							value={
								selectedLocation?.location_id === 0
									? "all"
									: (selectedLocation?.name?.toString() ?? "")
							}
							onValueChange={(v) =>
								setSelectedLocation(
									v === "all"
										? { location_id: 0, name: "All Locations", franchise_id: 1 }
										: locations.find((loc) => loc.name === v)!
								)
							}
						>
							<SelectTrigger className="w-[200px]">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">All Locations</SelectItem>
								{locations.map((loc) => (
									<SelectItem key={loc.location_id} value={loc.name}>
										{loc.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>

						<Button
							variant={
								isSelectedRange(presetRanges.today.start, presetRanges.today.end)
									? "zirple"
									: "outline"
							}
							className={cn(
								isSelectedRange(presetRanges.today.start, presetRanges.today.end) &&
								"hover:bg-zirple-300"
							)}
							onClick={() => {
								setStartDate(presetRanges.today.start);
								setEndDate(presetRanges.today.end);
							}}
						>
							Today
						</Button>
						<Button
							variant={
								isSelectedRange(presetRanges.week.start, presetRanges.week.end)
									? "zirple"
									: "outline"
							}
							className={cn(
								isSelectedRange(presetRanges.week.start, presetRanges.week.end) &&
								"hover:bg-zirple-300"
							)}
							onClick={() => {
								setStartDate(presetRanges.week.start);
								setEndDate(presetRanges.week.end);
							}}
						>
							This Week
						</Button>
						<Button
							variant={
								isSelectedRange(presetRanges.month.start, presetRanges.month.end)
									? "zirple"
									: "outline"
							}
							className={cn(
								isSelectedRange(presetRanges.month.start, presetRanges.month.end) &&
								"hover:bg-zirple-300"
							)}
							onClick={() => {
								setStartDate(presetRanges.month.start);
								setEndDate(presetRanges.month.end);
							}}
						>
							This Month
						</Button>
						<Button
							variant={
								isSelectedRange(presetRanges.year.start, presetRanges.year.end)
									? "zirple"
									: "outline"
							}
							className={cn(
								isSelectedRange(presetRanges.year.start, presetRanges.year.end) &&
								"hover:bg-zirple-300"
							)}
							onClick={() => {
								setStartDate(presetRanges.year.start);
								setEndDate(presetRanges.year.end);
							}}
						>
							This Year
						</Button>
						<Button
							variant={
								isSelectedRange(presetRanges.allTime.start, presetRanges.allTime.end)
									? "zirple"
									: "outline"
							}
							className={cn(
								isSelectedRange(presetRanges.allTime.start, presetRanges.allTime.end) &&
								"hover:bg-zirple-300"
							)}
							onClick={() => {
								setStartDate(presetRanges.allTime.start);
								setEndDate(presetRanges.allTime.end);
							}}
						>
							All Time
						</Button>

						<div className="flex items-center gap-2 flex-wrap">
							<div className="text-sm text-muted-foreground">Custom:</div>
							<input
								type="date"
								value={customStart}
								onChange={(e) => {
									setCustomStart(e.target.value);
									setCustomError("");
								}}
								className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
								aria-label="Custom start date"
							/>
							<div className="text-sm text-muted-foreground">to</div>
							<input
								type="date"
								value={customEnd}
								onChange={(e) => {
									setCustomEnd(e.target.value);
									setCustomError("");
								}}
								className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
								aria-label="Custom end date"
							/>
							<Button
								variant="outline"
								onClick={() => {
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
								}}
							>
								Apply
							</Button>
						</div>
						{customError ? (
							<div className="text-sm text-destructive">{customError}</div>
						) : null}
					</div>
					<div className="gap-4 flex flex-col">
						<div className="flex gap-4 flex-col md:flex-row">
							<div
								className="flex-1 overflow-y-auto max-h-[60vh]"
								style={{
									maskImage:
										"linear-gradient(to bottom, black 0%, black calc(100% - 32px), transparent 100%)",
									WebkitMaskImage:
										"linear-gradient(to bottom, black 0%, black calc(100% - 32px), transparent 100%)",
								}}
							>
								<div className="bg-card rounded-lg p-6">
									<div className="grid grid-cols-2 gap-2">
										{/* order money cards */}

										{cardConfigs.map((card) =>
											card.type === "graph" ? (
												<MetricGraphCard
													key={card.id}
													card={card}
													selected={selectedCard === card.id}
													onSelect={() => handleCardSelect(card.id)}
												/>
											) : (
												<div key={card.id} className="col-span-2">
													<MetricListCardWrapper
														card={card}
														selected={selectedCard === card.id}
														onSelect={() => handleCardSelect(card.id)}
													/>
												</div>
											)
										)}
									</div>
								</div>
							</div>
							{!isMobile && (
								<div className="w-3/5 flex-shrink-0" ref={chartContainerRef as any}>
									<div className="bg-card rounded-lg border p-12">
										{/* right hand side of content */}

										{availableMetrics.find(
											(m) => m.metricId === selectedMetricId
										)?.metricTypeId === 1 ? (
											<List data={metricData} />
										) : (
											<Chart data={metricData} />
										)}
									</div>
								</div>
							)}
						</div>
					</div>
				</main>
			</div>

			{isMobile && (
				<Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
					<DialogContent className="max-h-[90vh] overflow-y-auto">
						<DialogHeader>
							<DialogTitle>
								{selectedCardConfig?.title ?? "Details"}
							</DialogTitle>
						</DialogHeader>
						{availableMetrics.find((m) => m.metricId === selectedMetricId)
							?.metricTypeId === 1 ? (
							<List data={metricData} />
						) : (
							<Chart data={metricData} />
						)}
					</DialogContent>
				</Dialog>
			)}
		</>
	);
}
