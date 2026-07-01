"use client";

import { useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { EventRow } from "@/lib/events";
import { TimelineRow } from "./TimelineRow";
import { Histogram } from "./Histogram";
import { SidePanel } from "./SidePanel";

const ROW_HEIGHT = 36;

type Props = {
    events: EventRow[];
    /** Pin the histogram to this window so bars stay in place after filtering. */
    window?: { from: number; to: number };
    onRangeSelect?: (fromMs: number, toMs: number) => void;
};

export function Timeline({ events, window, onRangeSelect }: Props) {
    const [selected, setSelected] = useState<EventRow | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);

    const virtualizer = useVirtualizer({
        count: events.length,
        getScrollElement: () => scrollRef.current,
        estimateSize: () => ROW_HEIGHT,
        overscan: 12,
    });

    return (
        <div className="flex flex-col gap-3">
            <Histogram
                events={events}
                from={window?.from}
                to={window?.to}
                onRangeSelect={onRangeSelect}
            />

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
                                    style={{
                                        top: vi.start,
                                        height: vi.size,
                                    }}
                                >
                                    <TimelineRow
                                        event={event}
                                        selected={selected?.id === event.id}
                                        onClick={() => setSelected(event)}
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
