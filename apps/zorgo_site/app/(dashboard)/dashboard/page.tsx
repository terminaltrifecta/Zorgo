"use client";

import { useEffect, useRef, useState } from "react";
import PerformanceDataStore, {
	fetchData,
	useGetCardConfigs,
} from "@/stores/MetricStore";
import { useGetAvailableMetrics } from "@/stores/MetricStore";
import { useGetSelectedLocation } from "@zorgo/universal/store/LocationStore";
import { MetricRequest, MetricUIData, CardConfig } from "@zorgo/universal/interfaces";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { useGetMetricData } from "./components/MetricHooks";

import DashboardFilters from "./components/DashboardFilters";
import MetricGraphSummary from "./components/MetricGraphSummary";
import MetricListSummary from "./components/MetricListSummary";
import Chart from "./components/MetricGraph";
import List from "./components/MetricList";

type GraphCardConfig = Extract<CardConfig, { type: "graph" }>;

export default function DashboardPage() {
	const chartContainerRef = useRef<HTMLDivElement | null>(null);
	const selectedLocation = useGetSelectedLocation();
	const isMobile = useIsMobile();

	const [startDate, setStartDate] = useState<Date>(new Date("2025-01-01"));
	const [endDate, setEndDate] = useState<Date>(new Date("2025-12-31"));
	const [selectedCard, setSelectedCard] = useState<number>(1);
	const [isModalOpen, setIsModalOpen] = useState(false);

	const availableMetrics = useGetAvailableMetrics();
	const cardConfigs = useGetCardConfigs();
	const selectedMetricId =
		(cardConfigs.find((c) => c.id === selectedCard) ?? cardConfigs[0])
			?.metricId ?? 1;
	const selectedCardConfig = cardConfigs.find((c) => c.id === selectedCard);
	const metricData = useGetMetricData(selectedMetricId) as MetricUIData;

	useEffect(() => {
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
		const requests: MetricRequest[] = availableMetrics.map((metric) => ({
			franchiseId: 1,
			locationId:
				selectedLocation?.location_id === 0
					? []
					: [selectedLocation?.location_id!],
			metricId: metric.metricId,
			startDate: startDate.toISOString(),
			endDate: endDate.toISOString(),
		}));
		fetchData(requests);
	}, [availableMetrics, selectedLocation, startDate, endDate]);

	useEffect(() => {
		if (!isMobile) setIsModalOpen(false);
	}, [isMobile]);

	const handleCardSelect = (cardId: number) => {
		setSelectedCard(cardId);
		if (isMobile) setIsModalOpen(true);
	};

	return (
		<>
			<div className="flex flex-col min-h-screen bg-background">
				<header className="bg-card/50 backdrop-blur-sm">
					<div className="p-6">
						<h1 className="text-4xl font-bold text-gray-900">What's new?</h1>
					</div>
				</header>

				<main className="flex-1 p-6">
					<DashboardFilters
						initialStartDate={startDate}
						initialEndDate={endDate}
						onDateRangeChange={(start, end) => {
							setStartDate(start);
							setEndDate(end);
						}}
					/>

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
										{cardConfigs.map((card) =>
											card.type === "graph" ? (
												<MetricGraphSummary
													key={card.id}
													card={card as GraphCardConfig}
													selected={selectedCard === card.id}
													onClick={() => handleCardSelect(card.id)}
												/>
											) : (
												<div key={card.id} className="col-span-2">
													<MetricListSummary
														card={card}
														selected={selectedCard === card.id}
														onClick={() => handleCardSelect(card.id)}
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