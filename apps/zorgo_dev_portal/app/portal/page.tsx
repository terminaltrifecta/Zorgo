"use client";

import { useEffect, useMemo } from "react";
import { Activity } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { FilterBar } from "@/components/filter";
import { Timeline } from "@/components/timeline";
import { FleetStatusTiles } from "@/components/overview/FleetStatusTiles";
import { OrderTable } from "@zorgo/universal/components";
import { useMetric } from "@zorgo/universal/store/TelemetryStore";
import { useFilterStore } from "@/store/FilterStore";
import { useEventStore } from "@/store/EventStore";
import type { TableResult, MultiTimeseriesResult } from "@zorgo/universal/schemas";

export default function OverviewPage() {
    const rawFranchiseId = useFilterStore((s) => s.values.franchise);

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

    const base = { franchiseId: rawFranchiseId, startDate, endDate, groupSize: "hour" as const, comparison: "none" as const, timezone: "UTC", page: 1, pageSize: 50 };

    const fleet     = useMetric({ ...base, metricId: "fleet_health" });
    const histogram = useMetric({ ...base, metricId: "event_histogram" });

    const fleetResult     = fleet.data?.result.kind === "table"
        ? (fleet.data.result as TableResult)
        : null;
    const histogramResult = histogram.data?.result.kind === "multi_timeseries"
        ? (histogram.data.result as MultiTimeseriesResult)
        : null;

    const { results: eventsData, initialize: initEvents } = useEventStore();
    useEffect(() => {
        void initEvents({
            franchiseId: Number(rawFranchiseId) || undefined,
            startDate,
            endDate,
            page: 1,
            pageSize: 200,
        });
    }, [rawFranchiseId, startDate, endDate]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <Page>
            <PageHeader
                title="Analytics"
                description="System pulse and entry points into the dev portal surfaces."
                icon={<Activity className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <FilterBar axes={["franchise"]} />
            <FleetStatusTiles result={fleetResult} loading={fleet.loading} />
            {/* <p className="text-xs font-medium uppercase tracking-wide text-white/50">
                Activity — last 24h
            </p>
            <Timeline
                events={eventsData?.rows ?? []}
                histogramSeries={histogramResult?.series ?? []}
                window={{ from: fromMs, to: toMs }}
                showSource
            /> */}
            <p className="text-xs font-medium uppercase tracking-wide text-white/50">
                Orders
            </p>
            <OrderTable franchiseId={Number(rawFranchiseId) || undefined} />
        </Page>
    );
}
