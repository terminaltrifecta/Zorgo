"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { startOfDay, endOfDay } from "date-fns";
import { useGetSelectedLocation } from "@zorgo/universal/store/LocationStore";
import { AuthStore } from "@zorgo/universal/store/AuthStore";
import { isDeveloperEmail } from "@zorgo/universal/constants";
import { OrderStore, useMetric } from "@zorgo";
import type { MetricId } from "@zorgo/universal/schemas";
import type { MetricRequestParams } from "@zorgo";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";

import DashboardFilters from "./components/DashboardFilters";
import PastOrders from "./components/PastOrders";
import { TimeseriesCard } from "./components/TimeseriesCard";
import { TableCard } from "./components/TableCard";
import { MetricDetail } from "./components/MetricDetail";
import { DASHBOARD_CARDS } from "./dashboardCards";

function buildRequestParams(
	metricId: MetricId,
	startDate: Date,
	endDate: Date,
	franchiseId: number,
	locationId: number[],
	comparison = true,
): MetricRequestParams {
	return {
		metricId,
		franchiseId,
		locationId: locationId.length ? locationId : undefined,
		startDate: startDate.toISOString(),
		endDate: endDate.toISOString(),
		groupSize: "day",
		comparison: comparison ? "previous_period" : "none",
		timezone: "UTC",
		page: 1,
		pageSize: 50,
	};
}

export default function DashboardPage() {
	const selectedLocation = useGetSelectedLocation();
	const user = AuthStore((s) => s.user);
	const isMobile = useIsMobile();
	const showDevLink = isDeveloperEmail(user?.email ?? null);

	const [startDate, setStartDate] = useState<Date>(() =>
		startOfDay(new Date()),
	);
	const [endDate, setEndDate] = useState<Date>(() => endOfDay(new Date()));
	const [selectedMetricId, setSelectedMetricId] = useState<MetricId | null>(
		"revenue",
	);
	const [isModalOpen, setIsModalOpen] = useState(false);

	const franchiseId = selectedLocation?.franchise_id ?? 1;
	const locationId =
		selectedLocation?.location_id === 0 || !selectedLocation?.location_id
			? []
			: [selectedLocation!.location_id];

	const baseParams = useMemo(
		() => ({ startDate, endDate, franchiseId, locationId }),
		[startDate, endDate, franchiseId, locationId],
	);

	const selectedParams: MetricRequestParams | null = selectedMetricId
		? buildRequestParams(
				selectedMetricId,
				startDate,
				endDate,
				franchiseId,
				locationId,
			)
		: null;

	const { data: selectedData } = useMetric(selectedParams);

	const orders = OrderStore((state) => state.orders);
	const fetchOrders = OrderStore((state) => state.fetchOrders);

	useEffect(() => {
		if (selectedLocation?.location_id === 0) return;
		if (!selectedLocation?.location_id) return;
		fetchOrders(selectedLocation.location_id);
	}, [selectedLocation, fetchOrders]);

	useEffect(() => {
		if (!isMobile) setIsModalOpen(false);
	}, [isMobile]);

	const handleCardSelect = (metricId: MetricId) => {
		setSelectedMetricId(metricId);
		if (isMobile) setIsModalOpen(true);
	};

	const selectedCardConfig = DASHBOARD_CARDS.find(
		(c) => c.metricId === selectedMetricId,
	);
	const detailFormat =
		selectedCardConfig?.kind === "timeseries"
			? selectedCardConfig.format
			: "number";

	return (
		<>
			<div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col min-h-screen bg-background">
				<header className="mb-5 flex items-center justify-between gap-4">
					<h1 className="text-2xl font-semibold text-foreground tracking-tight">
						Overview
					</h1>
					{showDevLink && (
						<Link
							href="/dashboard/developer"
							className="text-sm text-muted-foreground hover:text-foreground transition-colors"
						>
							Developer metrics
						</Link>
					)}
				</header>

				<main className="flex-1 flex flex-col gap-6">
					<div className="sticky top-0 z-10 bg-background py-2 -mx-4 px-4 md:static md:py-0 md:mx-0 md:px-0">
						<DashboardFilters
							initialStartDate={startDate}
							initialEndDate={endDate}
							onDateRangeChange={(start, end) => {
								setStartDate(start);
								setEndDate(end);
							}}
						/>
					</div>

					<div className="flex flex-col md:flex-row gap-4 md:gap-5">
						{!isMobile && (
							<div className="w-full md:basis-[55%] md:min-w-0 md:flex-shrink-0 order-2 md:order-1 md:sticky md:top-20 self-start">
								<div className="rounded-lg border border-border bg-card p-4 sm:p-5 min-h-[380px] max-h-[calc(100vh-10rem)] overflow-hidden flex flex-col">
									<div className="min-h-[320px] flex-1 overflow-y-auto overflow-x-hidden">
										<MetricDetail
											data={selectedData}
											label={selectedCardConfig?.label ?? "Details"}
											format={detailFormat}
										/>
									</div>
								</div>
							</div>
						)}
						<div className="flex-1 min-h-0 order-1 md:order-2">
							<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
							{DASHBOARD_CARDS.map((card) => {
								const requestParams = buildRequestParams(
									card.metricId,
									startDate,
									endDate,
									franchiseId,
									locationId,
									card.comparison !== false,
								);
									if (card.kind === "timeseries") {
										const isRevenue = card.metricId === "revenue";
										return (
											<div
												key={card.metricId}
												className={isRevenue ? "sm:col-span-2" : undefined}>
												<TimeseriesCard
													label={card.label}
													requestParams={requestParams}
													aggregate={card.aggregate}
													format={card.format}
													size={isRevenue ? "large" : "default"}
													selected={selectedMetricId === card.metricId}
													onClick={() => handleCardSelect(card.metricId)}
												/>
											</div>
										);
									}
									return (
										<div key={card.metricId} className="sm:col-span-2">
											<TableCard
												label={card.label}
												requestParams={requestParams}
												previewRows={card.previewRows}
												selected={selectedMetricId === card.metricId}
												onClick={() => handleCardSelect(card.metricId)}
											/>
										</div>
									);
								})}
							</div>
						</div>
					</div>

					<section className="border-t border-border pt-6 mt-2">
						<h2 className="text-lg font-semibold text-foreground mb-3 tracking-tight">
							Past orders
						</h2>
						{selectedLocation?.location_id === 0 || !selectedLocation?.location_id ? (
							<p className="text-sm text-muted-foreground">
								Select a location to see past orders.
							</p>
						) : (
							<PastOrders orders={orders} />
						)}
					</section>
				</main>
			</div>

			{isMobile && (
				<Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
					<DialogContent className="max-h-[90vh] overflow-y-auto rounded-lg bg-card border-border shadow-md">
						<DialogHeader>
							<DialogTitle className="text-base font-semibold text-foreground">
								{selectedCardConfig?.label ?? "Details"}
							</DialogTitle>
						</DialogHeader>
						<MetricDetail
							data={selectedData}
							label={selectedCardConfig?.label ?? "Details"}
							format={detailFormat}
						/>
					</DialogContent>
				</Dialog>
			)}
		</>
	);
}
