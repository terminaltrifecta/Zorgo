"use client";

import { useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import type { EventRow, Severity } from "@/lib/events";

const SEVERITY_ORDER: Severity[] = ["debug", "info", "warn", "error"];
const COLOR: Record<Severity, string> = {
    debug: "bg-sev-debug",
    info: "bg-sev-info",
    warn: "bg-sev-warn",
    error: "bg-sev-error",
};

type Bucket = {
    /** ms */
    from: number;
    /** ms */
    to: number;
    counts: Record<Severity, number>;
    total: number;
};

type Props = {
    events: EventRow[];
    /** ms window start; defaults to 1h before max event */
    from?: number;
    /** ms window end; defaults to max event */
    to?: number;
    /** event-count threshold below which histogram is hidden */
    minEvents?: number;
    onRangeSelect?: (fromMs: number, toMs: number) => void;
};

/** Slim severity-stacked histogram. Auto-hides when sparse. Click-drag to filter time. */
export function Histogram({
    events,
    from,
    to,
    minEvents = 6,
    onRangeSelect,
}: Props) {
    const [dragRange, setDragRange] = useState<[number, number] | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const { buckets, start, end } = useMemo(() => {
        if (events.length === 0) return { buckets: [], start: 0, end: 0 };
        const times = events.map((e) => new Date(e.created_at).getTime());
        const latestEvent = Math.max(...times);
        const earliestEvent = Math.min(...times);
        const end = to ?? latestEvent;
        const start = from ?? Math.min(earliestEvent, end - 3600_000);
        return { buckets: bucketize(events, start, end), start, end };
    }, [events, from, to]);

    if (buckets.length === 0) return null;
    // ponytail: skip auto-hide when a window is pinned — user wants to see the empty range
    if (from == null && to == null && events.length < minEvents) return null;

    const maxTotal = Math.max(...buckets.map((b) => b.total), 1);

    const onMouseDown = (i: number) => setDragRange([i, i]);
    const onMouseEnter = (i: number) => {
        if (dragRange) setDragRange([dragRange[0], i]);
    };
    const onMouseUp = () => {
        if (!dragRange || !onRangeSelect) {
            setDragRange(null);
            return;
        }
        const [a, b] = dragRange;
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        const loBucket = buckets[lo];
        const hiBucket = buckets[hi];
        if (loBucket && hiBucket) {
            onRangeSelect(loBucket.from, hiBucket.to);
        }
        setDragRange(null);
    };

    const [dragLo, dragHi] = dragRange
        ? [Math.min(dragRange[0], dragRange[1]), Math.max(dragRange[0], dragRange[1])]
        : [-1, -1];

    return (
        <div className="flex flex-col gap-2">
            <div
                ref={containerRef}
                className="relative flex h-12 select-none items-end gap-1 rounded-xl border border-faintWhite/40 bg-darkerBg/50 p-2"
                onMouseUp={onMouseUp}
                onMouseLeave={() => setDragRange(null)}
            >
                {buckets.map((b, i) => {
                const heightPct =
                    b.total === 0 ? 0 : Math.max((b.total / maxTotal) * 100, 8);
                const inDrag = i >= dragLo && i <= dragHi;
                return (
                    <div
                        key={i}
                        title={tooltipFor(b)}
                        onMouseDown={() => onMouseDown(i)}
                        onMouseEnter={() => onMouseEnter(i)}
                        className={`group relative flex h-full flex-1 cursor-pointer flex-col justify-end rounded-sm transition-colors ${
                            inDrag ? "bg-white/15" : "bg-white/[0.03] hover:bg-white/10"
                        }`}
                    >
                        {b.total > 0 ? (
                            <div
                                className="flex flex-col-reverse overflow-hidden rounded-sm"
                                style={{ height: `${heightPct}%` }}
                            >
                                {SEVERITY_ORDER.map((sev) =>
                                    b.counts[sev] > 0 ? (
                                        <div
                                            key={sev}
                                            className={COLOR[sev]}
                                            style={{
                                                flexGrow: b.counts[sev],
                                                minHeight: 2,
                                            }}
                                        />
                                    ) : null,
                                )}
                            </div>
                        ) : null}
                    </div>
                );
            })}
            </div>
            <TimeAxis start={start} end={end} />
        </div>
    );
}

function TimeAxis({ start, end }: { start: number; end: number }) {
    const dayMs = 24 * 3600_000;
    const fmt = (ms: number) =>
        end - start <= dayMs ? format(ms, "h:mm a") : format(ms, "MMM d");
    return (
        <div className="flex justify-between px-2 font-mono text-xs tabular-nums text-white/30">
            <span>{fmt(start)}</span>
            <span>{fmt((start + end) / 2)}</span>
            <span>{fmt(end)}</span>
        </div>
    );
}

function bucketize(events: EventRow[], from: number, to: number): Bucket[] {
    const span = to - from;
    const bucketCount = chooseBucketCount(span);
    const bucketMs = Math.ceil(span / bucketCount);
    const buckets: Bucket[] = Array.from({ length: bucketCount }, (_, i) => ({
        from: from + i * bucketMs,
        to: from + (i + 1) * bucketMs,
        counts: { debug: 0, info: 0, warn: 0, error: 0 },
        total: 0,
    }));
    for (const e of events) {
        const t = new Date(e.created_at).getTime();
        if (t < from || t > to) continue;
        const idx = Math.min(
            Math.floor((t - from) / bucketMs),
            bucketCount - 1,
        );
        const bucket = buckets[idx];
        if (!bucket) continue;
        bucket.counts[e.severity]++;
        bucket.total++;
    }
    return buckets;
}

function chooseBucketCount(spanMs: number): number {
    const min = 60_000; // 1 min
    const hour = 3600_000;
    const day = 24 * hour;
    if (spanMs <= hour) return 60; // 1m buckets
    if (spanMs <= 6 * hour) return 72; // 5m
    if (spanMs <= day) return 24; // 1h
    if (spanMs <= 7 * day) return Math.ceil(spanMs / hour);
    return Math.ceil(spanMs / day);
}

function tooltipFor(b: Bucket): string {
    const fromStr = new Date(b.from).toLocaleTimeString();
    const counts: string[] = [];
    if (b.counts.error) counts.push(`${b.counts.error} error`);
    if (b.counts.warn) counts.push(`${b.counts.warn} warn`);
    if (b.counts.info) counts.push(`${b.counts.info} info`);
    if (b.counts.debug) counts.push(`${b.counts.debug} debug`);
    return `${fromStr}  ·  ${counts.join(", ") || "no events"}`;
}
