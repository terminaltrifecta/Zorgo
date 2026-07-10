"use client";

import { useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { TimeseriesSeries } from "@zorgo/universal/schemas";
import type { EventRow, HealthStatus } from "@zorgo";
import { TimelineRow } from "./TimelineRow";
import { Histogram } from "./Histogram";
import { SidePanel } from "./SidePanel";

const ROW_HEIGHT = 36;

type Props = {
    events: EventRow[];
    /** Pre-bucketed series from event_histogram metric. */
    histogramSeries?: TimeseriesSeries[];
    /** Pin the histogram to this window so bars stay in place after filtering. */
    window?: { from: number; to: number };
    onRangeSelect?: (fromMs: number, toMs: number) => void;
    /** Show elapsed time from the first event instead of "X ago". */
    relative?: boolean;
    /** Show the per-row source pill — for mixed-source views (e.g. request trace). Off when grouped by source. */
    showSource?: boolean;
    /** device.status_changed events — renders a health ribbon above the histogram. */
    statusChangedEvents?: EventRow[];
    currentStatus?: HealthStatus | null;
};

export function Timeline({ events, histogramSeries = [], window, onRangeSelect, relative, showSource, statusChangedEvents, currentStatus }: Props) {
    const [selected, setSelected] = useState<EventRow | null>(null);
    const baseMs = relative && events.length > 0
        ? new Date(events[0]!.created_at).getTime()
        : undefined;
    const scrollRef = useRef<HTMLDivElement>(null);

    // Derive window bounds for histogram: prefer explicit window, else events time range.
    const histogramWindow = window ?? deriveWindow(events);

    const virtualizer = useVirtualizer({
        count: events.length,
        getScrollElement: () => scrollRef.current,
        estimateSize: () => ROW_HEIGHT,
        overscan: 12,
    });

    const handleRibbonClick = (event: EventRow) => {
        const idx = events.findIndex((e) => e.id === event.id);
        if (idx >= 0) {
            virtualizer.scrollToIndex(idx, { align: "center" });
            setSelected(events[idx] ?? null);
        }
    };

    return (
        <div className="flex flex-col gap-3">
            {histogramWindow ? (
                <div className="flex flex-col gap-1">
                    {statusChangedEvents && (
                        <HealthRibbon
                            events={statusChangedEvents}
                            currentStatus={currentStatus ?? null}
                            from={histogramWindow.from}
                            to={histogramWindow.to}
                            onSegmentClick={handleRibbonClick}
                        />
                    )}
                    <Histogram
                        series={histogramSeries}
                        from={histogramWindow.from}
                        to={histogramWindow.to}
                        onRangeSelect={onRangeSelect}
                    />
                </div>
            ) : null}

            {events.length === 0 ? (
                <div className="flex items-center justify-center py-12 text-sm text-white/40">
                    Quiet. No events match these filters.
                </div>
            ) : (
                <div
                    ref={scrollRef}
                    className="h-[600px] overflow-y-auto rounded-2xl border border-faintWhite bg-primaryBg"
                >
                    <div
                        className="relative"
                        style={{ height: virtualizer.getTotalSize() }}
                    >
                        {virtualizer.getVirtualItems().map((vi) => {
                            const event = events[vi.index];
                            if (!event) return null;
                            return (
                                <div
                                    key={event.id}
                                    className="absolute inset-x-0 px-2"
                                    style={{ top: vi.start, height: vi.size }}
                                >
                                    <TimelineRow
                                        event={event}
                                        selected={selected?.id === event.id}
                                        onClick={() => setSelected(event)}
                                        baseMs={baseMs}
                                        showSource={showSource}
                                    />
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            <SidePanel event={selected} onClose={() => setSelected(null)} />
        </div>
    );
}


type RibbonSegment = { status: HealthStatus; startMs: number; endMs: number; event: EventRow | null };

function HealthRibbon({ events, currentStatus, from, to, onSegmentClick }: {
    events: EventRow[];
    currentStatus: HealthStatus | null;
    from: number;
    to: number;
    onSegmentClick: (event: EventRow) => void;
}) {
    const segments = useMemo<RibbonSegment[]>(() => {
        const sorted = [...events]
            .filter((e) => e.event_name === "device.status_changed")
            .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

        if (sorted.length === 0) {
            return currentStatus ? [{ status: currentStatus, startMs: from, endMs: to, event: null }] : [];
        }

        const segs: RibbonSegment[] = [];
        const firstPayload = sorted[0]!.payload as { from: HealthStatus | null; to: HealthStatus };
        if (firstPayload.from != null) {
            segs.push({ status: firstPayload.from, startMs: from, endMs: new Date(sorted[0]!.created_at).getTime(), event: null });
        }
        sorted.forEach((ev, i) => {
            const p = ev.payload as { to: HealthStatus };
            segs.push({
                status: p.to,
                startMs: new Date(ev.created_at).getTime(),
                endMs: i + 1 < sorted.length ? new Date(sorted[i + 1]!.created_at).getTime() : to,
                event: ev,
            });
        });
        return segs;
    }, [events, currentStatus, from, to]);

    if (segments.length === 0) return null;

    return (
        <div className="flex h-2 overflow-hidden rounded-full">
            {segments.map((seg, i) => (
                <div
                    key={i}
                    title={seg.status}
                    onClick={() => seg.event && onSegmentClick(seg.event)}
                    className={`${{ healthy: "bg-success", degraded: "bg-warning", unhealthy: "bg-destructive", offline: "bg-gray-300" }[seg.status]} transition-opacity ${seg.event ? "cursor-pointer hover:opacity-70" : ""}`}
                    style={{ width: `${Math.max(((seg.endMs - seg.startMs) / (to - from)) * 100, 0)}%` }}
                />
            ))}
        </div>
    );
}

function deriveWindow(events: EventRow[]): { from: number; to: number } | null {
    if (events.length === 0) return null;
    const times = events.map((e) => new Date(e.created_at).getTime());
    return { from: Math.min(...times), to: Math.max(...times) };
}
