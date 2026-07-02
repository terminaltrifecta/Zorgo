"use client";

import { use, useEffect, useMemo } from "react";
import { Tv } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { Timeline } from "@/components/timeline";
import { FilterBar, useFilters, type FilterAxis } from "@/components/filter";
import { useMetric } from "@zorgo/universal/store/TelemetryStore";
import { useEventStore } from "@/store/EventStore";
import type { EventRow, Severity } from "@zorgo";

const axes: FilterAxis[] = [
    {
        key: "time",
        label: "Time",
        type: "time",
    },
    {
        key: "severity",
        label: "Severity",
        type: "multi",
        options: [
            { value: "debug", label: "Debug" },
            { value: "info",  label: "Info"  },
            { value: "warn",  label: "Warn"  },
            { value: "error", label: "Error" },
        ],
    },
    {
        key: "q",
        label: "Search",
        type: "text",
        placeholder: "event name…",
    },
];

const DEFAULT_WINDOW_MS = 24 * 60 * 60_000;

export default function DeviceDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = use(params);
    const { values, setValue } = useFilters(axes);

    const now = useMemo(() => Date.now(), []);
    const apiWindow = useMemo(
        () => parseTimeWindow(values.time) ?? { from: now - DEFAULT_WINDOW_MS, to: now },
        [values.time, now],
    );

    const startDate = useMemo(() => new Date(apiWindow.from).toISOString(), [apiWindow.from]);
    const endDate   = useMemo(() => new Date(apiWindow.to).toISOString(),   [apiWindow.to]);

    const { data: histData, loading: histLoading } = useMetric({
        metricId:   "event_histogram",
        franchiseId: "1", // ponytail: ignored server-side when deviceId is set
        deviceId:   id,
        startDate,
        endDate,
        groupSize:  "hour",
        comparison: "none",
        timezone:   "UTC",
        page:       1,
        pageSize:   50,
    });

    const { results: listData, loading: listLoading } = useEventStore();
    const initialize = useEventStore((s) => s.initialize);

    useEffect(() => {
        void initialize({ deviceId: Number(id), startDate, endDate, page: 1, pageSize: 100 });
    }, [id, startDate, endDate]); // eslint-disable-line react-hooks/exhaustive-deps

    const histogramSeries = useMemo(
        () => (histData?.result.kind === "multi_timeseries" ? histData.result.series : []),
        [histData],
    );

    const allEvents = listData?.rows ?? [];
    const filtered  = useMemo(() => applyFilters(allEvents, values), [allEvents, values]);
    const loading   = histLoading || listLoading;

    return (
        <Page>
            <PageHeader
                title={`Device #${id}`}
                icon={<Tv className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <FilterBar axes={axes} />
            {loading ? (
                <p className="text-sm text-white/40">Loading…</p>
            ) : (
                <Timeline
                    events={filtered}
                    histogramSeries={histogramSeries}
                    window={apiWindow}
                    onRangeSelect={(fromMs, toMs) => setValue("time", `from:${fromMs},to:${toMs}`)}
                />
            )}
        </Page>
    );
}

function applyFilters(
    events: EventRow[],
    values: Record<string, string | undefined>,
): EventRow[] {
    const win = parseTimeWindow(values.time);
    const sev = values.severity?.split(",").filter(Boolean) as Severity[] | undefined;
    const q   = values.q?.trim().toLowerCase();

    return events.filter((e) => {
        if (win) {
            const t = +new Date(e.created_at);
            if (t < win.from || t > win.to) return false;
        }
        if (sev && sev.length > 0 && !sev.includes(e.severity)) return false;
        if (q && !e.event_name.toLowerCase().includes(q)) return false;
        return true;
    });
}

function parseTimeWindow(value: string | undefined): { from: number; to: number } | null {
    if (!value) return null;
    if (value.startsWith("from:")) {
        const match = /^from:(\d+),to:(\d+)$/.exec(value);
        if (!match) return null;
        return { from: Number(match[1]), to: Number(match[2]) };
    }
    const now = Date.now();
    const presets: Record<string, number> = {
        "15m": 15 * 60_000,
        "1h":  60 * 60_000,
        "6h":  6 * 60 * 60_000,
        "24h": 24 * 60 * 60_000,
        "7d":  7 * 24 * 60 * 60_000,
    };
    const ms = presets[value];
    if (!ms) return null;
    return { from: now - ms, to: now };
}
