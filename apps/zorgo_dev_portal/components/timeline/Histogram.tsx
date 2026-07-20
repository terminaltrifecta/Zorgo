"use client";

import { useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import type { TimeseriesSeries } from "@zorgo/universal/schemas";
import type { Severity } from "@/lib/events";
import { SEVERITY_BG } from "./SeverityBar";

const SEVERITY_ORDER: Severity[] = ["debug", "info", "warn", "error"];
const COLOR = SEVERITY_BG;

type Bucket = {
    bucket: string; // ISO string
    counts: Record<Severity, number>;
    total: number;
};

type Props = {
    series: TimeseriesSeries[];
    /** ms window start */
    from: number;
    /** ms window end */
    to: number;
    /** event-count threshold below which histogram is hidden */
    minEvents?: number;
    onRangeSelect?: (fromMs: number, toMs: number) => void;
};

/** Severity-stacked histogram. Consumes pre-bucketed multi_timeseries from the backend. */
export function Histogram({ series, from, to, minEvents = 6, onRangeSelect }: Props) {
    const [dragRange, setDragRange] = useState<[number, number] | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const buckets = useMemo<Bucket[]>(() => {
        if (series.length === 0) return [];
        // Collect all unique bucket timestamps across all series
        const keys = Array.from(
            new Set(series.flatMap((s) => s.points.map((p) => p.bucket))),
        ).sort();
        return keys.map((bucket) => {
            const counts = Object.fromEntries(
                SEVERITY_ORDER.map((sev) => {
                    const s = series.find((s) => s.seriesId === sev);
                    const pt = s?.points.find((p) => p.bucket === bucket);
                    return [sev, pt?.value ?? 0];
                }),
            ) as Record<Severity, number>;
            return { bucket, counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
        });
    }, [series]);

    const totalEvents = buckets.reduce((a, b) => a + b.total, 0);

    if (buckets.length === 0 || totalEvents < minEvents) return null;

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
            onRangeSelect(
                new Date(loBucket.bucket).getTime(),
                new Date(hiBucket.bucket).getTime(),
            );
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
                    const heightPct = b.total === 0 ? 0 : Math.max((b.total / maxTotal) * 100, 8);
                    const inDrag = i >= dragLo && i <= dragHi;
                    return (
                        <div
                            key={b.bucket}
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
                                                style={{ flexGrow: b.counts[sev], minHeight: 2 }}
                                            />
                                        ) : null,
                                    )}
                                </div>
                            ) : null}
                        </div>
                    );
                })}
            </div>
            <TimeAxis from={from} to={to} />
        </div>
    );
}

function TimeAxis({ from, to }: { from: number; to: number }) {
    const dayMs = 86_400_000;
    const fmt = (ms: number) => (to - from <= dayMs ? format(ms, "h:mm a") : format(ms, "MMM d"));
    return (
        <div className="flex justify-between px-2 font-mono text-xs tabular-nums text-white/30">
            <span>{fmt(from)}</span>
            <span>{fmt((from + to) / 2)}</span>
            <span>{fmt(to)}</span>
        </div>
    );
}

function tooltipFor(b: Bucket): string {
    const fromStr = new Date(b.bucket).toLocaleTimeString();
    const counts: string[] = [];
    if (b.counts.error) counts.push(`${b.counts.error} error`);
    if (b.counts.warn) counts.push(`${b.counts.warn} warn`);
    if (b.counts.info) counts.push(`${b.counts.info} info`);
    if (b.counts.debug) counts.push(`${b.counts.debug} debug`);
    return `${fromStr}  ·  ${counts.join(", ") || "no events"}`;
}
