"use client";

import { useEffect, useState } from "react";
import { startOfDay, endOfDay } from "date-fns";
import { useGetSelectedLocation } from "@zorgo/universal/store/LocationStore";
import { OrderStore, useMetric } from "@zorgo";
import type { MetricId, MetricResponse } from "@zorgo/universal/schemas";
import type { MetricRequestParams } from "@zorgo";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

import DashboardFilters from "./components/DashboardFilters";
<<<<<<< HEAD:apps/zorgo_site/app/(dashboard)/dashboard/page.tsx
import { devShellClass, devSectionClass } from "@/lib/devMetricsUi";
=======
import { devSectionClass } from "./developer/devMetricsUi";
>>>>>>> main:apps/zorgo_site/app/(dashboard)/performance/page.tsx
import PastOrders from "./components/PastOrders";
import { MetricCard, gridSpanClass } from "./components/MetricCard";
import { TimeseriesSummary } from "./components/metricTypes/summary/TimeseriesSummary";
import { TableSummary } from "./components/metricTypes/summary/TableSummary";
import { ScalarSummary } from "./components/metricTypes/summary/ScalarSummary";
import { FunnelSummary } from "./components/metricTypes/summary/FunnelSummary";
import { MetricDetail } from "./components/metricTypes/detail";
import { DASHBOARD_CARDS, type DashboardCardConfig } from "./dashboardCards";
import type { MetricFormat } from "./components/metricTypes/shared/formatters";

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

function getDetailFormat(
    config: DashboardCardConfig | undefined,
): MetricFormat {
    if (!config) return "number";
    if (config.kind === "timeseries") return config.format;
    if (config.kind === "scalar") return config.format ?? "number";
    return "number";
}

const EXPANDABLE_KINDS = new Set(["timeseries", "table"]);

function isExpandable(config: DashboardCardConfig): boolean {
    return EXPANDABLE_KINDS.has(config.kind);
}

function renderSummary(
    config: DashboardCardConfig,
    data: MetricResponse,
    dashboardDark?: boolean,
) {
    const { result, comparison } = data;

    switch (config.kind) {
        case "timeseries":
            if (result.kind !== "timeseries") return null;
            return (
                <TimeseriesSummary
                    points={result.points}
                    label={config.label}
                    aggregate={config.aggregate}
                    format={config.format}
                    comparison={comparison}
                    large={config.size === "big"}
                    dashboardDark={dashboardDark}
                />
            );
        case "table":
            if (result.kind !== "table") return null;
            return (
                <TableSummary
                    columns={result.columns}
                    rows={result.rows}
                    label={config.label}
                    previewRows={config.previewRows}
                    comparison={comparison}
                    dashboardDark={dashboardDark}
                />
            );
        case "scalar":
            if (result.kind !== "scalar") return null;
            return (
                <ScalarSummary
                    value={result.value}
                    label={config.label}
                    format={config.format}
                    unit={result.unit}
                    comparison={comparison}
                    dashboardDark={dashboardDark}
                />
            );
        case "funnel":
            if (result.kind !== "funnel") return null;
            return (
                <FunnelSummary
                    stages={result.stages}
                    label={config.label}
                    comparison={comparison}
                    dashboardDark={dashboardDark}
                />
            );
        default:
            return null;
    }
}

function CardSlot({
    config,
    requestParams,
    selected,
    onSelect,
}: {
    config: DashboardCardConfig;
    requestParams: MetricRequestParams;
    selected: boolean;
    onSelect: () => void;
}) {
    const { data, loading, error } = useMetric(requestParams);
    const expandable = isExpandable(config);

    return (
        <MetricCard
            size={config.size}
            selected={expandable ? selected : undefined}
            onClick={expandable ? onSelect : undefined}
            loading={loading && !data}
            error={error}
            label={config.label}
            dashboardDark
        >
            {data ? renderSummary(config, data, true) : null}
        </MetricCard>
    );
}

export default function DashboardPage() {
    const selectedLocation = useGetSelectedLocation();
    const isMobile = useIsMobile();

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

    const selectedCardConfig = DASHBOARD_CARDS.find(
        (c) => c.metricId === selectedMetricId,
    );
    const detailFormat = getDetailFormat(selectedCardConfig);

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

    return (
        <>
            <div
                className={cn(
                    "max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col min-h-screen bg-primaryBg text-white [&_a]:text-white/90 [&_a:hover]:text-white",
                )}
            >
                <header className="mb-5 flex items-center justify-between gap-4">
                    <h1 className="text-2xl font-semibold text-white tracking-tight">
                        Overview
                    </h1>
<<<<<<< HEAD:apps/zorgo_site/app/(dashboard)/dashboard/page.tsx
=======
                    {showDevLink && (
                        <Link
                            href="/performance/developer"
                            className="text-sm text-white/75 hover:text-white transition-colors"
                        >
                            Developer metrics
                        </Link>
                    )}
>>>>>>> main:apps/zorgo_site/app/(dashboard)/performance/page.tsx
                </header>

                <main className="flex-1 flex flex-col gap-6">
                    <div className="sticky top-0 z-10 bg-primaryBg py-2 md:static md:py-0">
                        <DashboardFilters
                            variant="developer"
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
                                <div
                                    className={cn(
                                        devSectionClass,
                                        "min-h-[380px] max-h-[calc(100vh-10rem)] overflow-hidden flex flex-col",
                                    )}
                                >
                                    <div className="min-h-[320px] flex-1 overflow-y-auto overflow-x-hidden">
                                        <MetricDetail
                                            data={selectedData}
                                            label={
                                                selectedCardConfig?.label ??
                                                "Details"
                                            }
                                            format={detailFormat}
                                            dashboardDark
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
                                    return (
                                        <div
                                            key={card.metricId}
                                            className={gridSpanClass(card.size)}
                                        >
                                            <CardSlot
                                                config={card}
                                                requestParams={requestParams}
                                                selected={
                                                    selectedMetricId ===
                                                    card.metricId
                                                }
                                                onSelect={() =>
                                                    handleCardSelect(
                                                        card.metricId,
                                                    )
                                                }
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <section className="border-t border-white/15 pt-6 mt-2">
                        <h2 className="text-lg font-semibold text-white mb-3 tracking-tight">
                            Past orders
                        </h2>
                        {selectedLocation?.location_id === 0 ||
                        !selectedLocation?.location_id ? (
                            <p className="text-sm text-white/65">
                                Select a location to see past orders.
                            </p>
                        ) : (
                            <PastOrders orders={orders} dashboardDark />
                        )}
                    </section>
                </main>
            </div>

            {isMobile && (
                <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
                    <DialogContent className="max-h-[90vh] overflow-y-auto rounded-lg border-white/15 bg-backgroundBlack text-white shadow-md">
                        <DialogHeader>
                            <DialogTitle className="text-base font-semibold text-white">
                                {selectedCardConfig?.label ?? "Details"}
                            </DialogTitle>
                        </DialogHeader>
                        <MetricDetail
                            data={selectedData}
                            label={selectedCardConfig?.label ?? "Details"}
                            format={detailFormat}
                            dashboardDark
                        />
                    </DialogContent>
                </Dialog>
            )}
        </>
    );
}
