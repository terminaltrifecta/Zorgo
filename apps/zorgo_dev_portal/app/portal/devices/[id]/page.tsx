"use client";

import { use, useMemo, useState, useEffect } from "react";
import { Tv } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { Timeline } from "@/components/timeline";
import { FilterBar, useFilters, type FilterAxis } from "@/components/filter";
import { getSampleEvents } from "@/lib/sampleEvents";
import type { EventRow, Severity } from "@/lib/events";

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
            { value: "info", label: "Info" },
            { value: "warn", label: "Warn" },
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

export default function DeviceDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = use(params);
    const { values, setValue } = useFilters(axes);
    const [events, setEvents] = useState<EventRow[]>([]);

    // Generate sample events client-side on mount so timestamps stay "now"-relative.
    useEffect(() => {
        setEvents(getSampleEvents());
    }, []);

    const window = parseTimeWindow(values.time);
    const filtered = useMemo(
        () => applyFilters(events, values),
        [events, values],
    );

    return (
        <Page>
            <PageHeader
                title={`Device #${id}`}
                description="Hardcoded sample events — Pass 4 wires real data and entity header chips."
                icon={<Tv className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <FilterBar axes={axes} />
            <Timeline
                events={filtered}
                window={window ?? undefined}
                onRangeSelect={(fromMs, toMs) =>
                    setValue("time", `from:${fromMs},to:${toMs}`)
                }
            />
        </Page>
    );
}

function applyFilters(
    events: EventRow[],
    values: Record<string, string | undefined>,
): EventRow[] {
    const win = parseTimeWindow(values.time);
    const sev = values.severity?.split(",").filter(Boolean) as
        | Severity[]
        | undefined;
    const q = values.q?.trim().toLowerCase();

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
        "1h": 60 * 60_000,
        "6h": 6 * 60 * 60_000,
        "24h": 24 * 60 * 60_000,
        "7d": 7 * 24 * 60 * 60_000,
    };
    const ms = presets[value];
    if (!ms) return null;
    return { from: now - ms, to: now };
}
