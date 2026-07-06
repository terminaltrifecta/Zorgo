"use client";

import { useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { TimeseriesSeries } from "@zorgo/universal/schemas";
import type { EventRow } from "@/lib/events";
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
};

export function Timeline({ events, histogramSeries = [], window, onRangeSelect, relative, showSource }: Props) {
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

    return (
        <div className="flex flex-col gap-3">
            {histogramWindow ? (
                <Histogram
                    series={histogramSeries}
                    from={histogramWindow.from}
                    to={histogramWindow.to}
                    onRangeSelect={onRangeSelect}
                />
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

function deriveWindow(events: EventRow[]): { from: number; to: number } | null {
    if (events.length === 0) return null;
    const times = events.map((e) => new Date(e.created_at).getTime());
    return { from: Math.min(...times), to: Math.max(...times) };
}
