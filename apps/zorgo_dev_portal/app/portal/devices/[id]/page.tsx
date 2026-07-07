"use client";

import { use, useEffect, useMemo } from "react";
import { Tv } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { Timeline } from "@/components/timeline";
import { FilterBar } from "@/components/filter";
import { DeviceHealth } from "@/components/health/DeviceHealth";
import { useMetric } from "@zorgo/universal/store/TelemetryStore";
import { useEventStore } from "@/store/EventStore";
import { useFilterStore } from "@/store/FilterStore";
import type { Severity } from "@zorgo";

const DEFAULT_WINDOW_MS = 24 * 60 * 60_000;

export default function DeviceDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = use(params);
    const values = useFilterStore((s) => s.values);

    const now = useMemo(() => Date.now(), []);

    const apiWindow = useMemo(() => {
        const m = values.time ? /^from:(\d+),to:(\d+)$/.exec(values.time) : null;
        return m ? { from: Number(m[1]), to: Number(m[2]) } : { from: now - DEFAULT_WINDOW_MS, to: now };
    }, [values.time, now]);

    const startDate = useMemo(() => new Date(apiWindow.from).toISOString(), [apiWindow.from]);
    const endDate   = useMemo(() => new Date(apiWindow.to).toISOString(),   [apiWindow.to]);

    const severity = values.severity?.split(",").filter(Boolean) as Severity[] | undefined;

    const { data: histData, loading: histLoading } = useMetric({
        metricId:    "event_histogram",
        franchiseId: "1",
        deviceId:    id,
        startDate,
        endDate,
        groupSize:   "hour",
        comparison:  "none",
        timezone:    "UTC",
        page:        1,
        pageSize:    50,
    });

    const { results: listData, loading: listLoading } = useEventStore();
    const initialize = useEventStore((s) => s.initialize);

    useEffect(() => {
        void initialize({
            deviceId:  Number(id),
            startDate,
            endDate,
            severity:  severity?.length ? severity : undefined,
            page:      1,
            pageSize:  100,
        });
    }, [id, startDate, endDate, values.severity]); // eslint-disable-line react-hooks/exhaustive-deps

    const histogramSeries = useMemo(
        () => (histData?.result.kind === "multi_timeseries" ? histData.result.series : []),
        [histData],
    );

    const allEvents  = listData?.rows ?? [];
    const search     = values.search?.toLowerCase();
    const filtered   = useMemo(
        () => search ? allEvents.filter((e) => e.event_name.toLowerCase().includes(search)) : allEvents,
        [allEvents, search],
    );
    const loading = histLoading || listLoading;

    return (
        <Page>
            <PageHeader
                title={`Device #${id}`}
                icon={<Tv className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <DeviceHealth deviceId={Number(id)} />
            <FilterBar axes={["time", "severity", "search"]} />
            {loading ? (
                <p className="text-sm text-white/40">Loading…</p>
            ) : (
                <Timeline
                    events={filtered}
                    histogramSeries={histogramSeries}
                    window={apiWindow}
                    onRangeSelect={(fromMs, toMs) =>
                        useFilterStore.getState().setValue("time", `from:${fromMs},to:${toMs}`)
                    }
                />
            )}
        </Page>
    );
}
