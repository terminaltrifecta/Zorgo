"use client";

import { useMemo } from "react";
import { Activity } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { FilterBar, useFilters, type FilterAxis } from "@/components/filter";
import { Histogram } from "@/components/timeline";
import { FleetStatusTiles } from "@/components/overview/FleetStatusTiles";
import { useMetric } from "@zorgo/universal/store/TelemetryStore";
import { useLocationStore } from "@zorgo/universal/store/LocationStore";
import type { TableResult, MultiTimeseriesResult } from "@zorgo/universal/schemas";

export default function OverviewPage() {
    const franchises = useLocationStore((s) => s.franchises);

    const axes = useMemo<FilterAxis[]>(() => [
        {
            key: "franchise",
            label: "Franchise",
            type: "select",
            persist: true,
            options: franchises.map((f) => ({ value: String(f.franchise_id), label: f.name })),
        },
    ], [franchises]);

    const filters = useFilters(axes);
    const franchiseId = filters.values.franchise ?? "1";

    // Stable 24h window — recomputed on mount, not each render.
    const { startDate, endDate, fromMs, toMs } = useMemo(() => {
        const to = Date.now();
        const from = to - 24 * 60 * 60_000;
        return {
            startDate: new Date(from).toISOString(),
            endDate:   new Date(to).toISOString(),
            fromMs:    from,
            toMs:      to,
        };
    }, []);

    const base = { franchiseId, startDate, endDate, groupSize: "hour" as const, comparison: "none" as const, timezone: "UTC", page: 1, pageSize: 50 };

    const fleet     = useMetric({ ...base, metricId: "fleet_health" });
    const histogram = useMetric({ ...base, metricId: "event_histogram" });

    const fleetResult     = fleet.data?.result.kind === "table"
        ? (fleet.data.result as TableResult)
        : null;
    const histogramResult = histogram.data?.result.kind === "multi_timeseries"
        ? (histogram.data.result as MultiTimeseriesResult)
        : null;

    return (
        <Page>
            <PageHeader
                title="Developer"
                description="System pulse and entry points into the dev portal surfaces."
                icon={<Activity className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <FilterBar axes={axes} filters={filters} />
            <FleetStatusTiles result={fleetResult} loading={fleet.loading} />
            <div className="rounded-2xl border border-faintWhite bg-lighterBg p-4">
                <p className="mb-3 text-xs font-medium uppercase tracking-wide text-white/50">
                    Activity — last 24h
                </p>
                <Histogram
                    series={histogramResult?.series ?? []}
                    from={fromMs}
                    to={toMs}
                />
            </div>
        </Page>
    );
}
