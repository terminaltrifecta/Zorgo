import { useState, useMemo, useRef, useEffect } from "react";

type QueueEventStatus = "queued" | "sent";
type QueueEventPoint = {
    id: string;
    timestamp: number;
    status: QueueEventStatus;
    strategy: string;
    customer: string;
    didOrder?: boolean;
};

const DAY_MS = 86_400_000;

function startOfDayMs(v: number) {
    const d = new Date(v);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
}

function buildSampleMessageQueueData(): QueueEventPoint[] {
    const todayStart = startOfDayMs(Date.now());
    const sampleEvents = [
        { dayOffset: -7, hour: 9, status: "sent", strategy: "Habit Builder", customer: "A. Rivera", didOrder: true },
        { dayOffset: -6, hour: 15, status: "sent", strategy: "Routine Rescuer", customer: "M. Kent", didOrder: false },
        { dayOffset: -5, hour: 11, status: "sent", strategy: "Habit Builder", customer: "J. Patel", didOrder: true },
        { dayOffset: -3, hour: 10, status: "sent", strategy: "Routine Rescuer", customer: "C. Cole", didOrder: false },
        { dayOffset: -2, hour: 17, status: "sent", strategy: "Habit Builder", customer: "T. Khan", didOrder: true },
        { dayOffset: -1, hour: 13, status: "sent", strategy: "Routine Rescuer", customer: "R. Lee", didOrder: false },
        { dayOffset: 0, hour: 8, status: "queued", strategy: "Habit Builder", customer: "S. Martin", didOrder: false },
        { dayOffset: 0, hour: 14, status: "queued", strategy: "Routine Rescuer", customer: "D. Brooks", didOrder: false },
        { dayOffset: 1, hour: 9, status: "queued", strategy: "Habit Builder", customer: "E. Young", didOrder: false },
        { dayOffset: 2, hour: 12, status: "queued", strategy: "Routine Rescuer", customer: "P. Cruz", didOrder: false },
        { dayOffset: 3, hour: 18, status: "queued", strategy: "Habit Builder", customer: "G. Quinn", didOrder: false },
        { dayOffset: 5, hour: 10, status: "queued", strategy: "Routine Rescuer", customer: "K. Mason", didOrder: false },
        { dayOffset: 7, hour: 16, status: "queued", strategy: "Habit Builder", customer: "L. Stone", didOrder: false },
    ] as const;

    return sampleEvents.map((event, i) => ({
        id: `sample-${i}`,
        timestamp: todayStart + event.dayOffset * DAY_MS + event.hour * 60 * 60 * 1000,
        status: event.status,
        strategy: event.strategy,
        customer: event.customer,
        didOrder: event.didOrder,
    }));
}


export default function MessageQueueTimelinePrototype() {
    const CHART_H = 280;
    const AXIS_Y = 130;
    const PX_PER_DAY = 160;
    const PILL_W = 88;
    const PILL_H = 34;
    // Alternate stem lengths to stagger overlapping pills on same day
    const STEM_LENGTHS: [number, number] = [54, 70];

    const timelineData = useMemo(() => buildSampleMessageQueueData(), []);
    const containerRef = useRef<HTMLDivElement>(null);
    const [hoveredId, setHoveredId] = useState<string | null>(null);

    const dateFormatter = useMemo(
        () => new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }),
        [],
    );
    const dateTimeFormatter = useMemo(
        () =>
            new Intl.DateTimeFormat(undefined, {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
            }),
        [],
    );

    const minTs = useMemo(
        () => startOfDayMs(Math.min(...timelineData.map((p) => p.timestamp))) - 2 * DAY_MS,
        [timelineData],
    );
    const maxTs = useMemo(
        () => startOfDayMs(Math.max(...timelineData.map((p) => p.timestamp))) + 3 * DAY_MS,
        [timelineData],
    );
    const totalMs = maxTs - minTs;
    const chartWidth = Math.max(1000, Math.round((totalMs / DAY_MS) * PX_PER_DAY));

    const xFor = (ts: number) => Math.round(((ts - minTs) / totalMs) * chartWidth);
    const todayX = xFor(Date.now());
    const todayDay = startOfDayMs(Date.now());

    // Convert vertical wheel scroll into horizontal scroll
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const handler = (e: WheelEvent) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                el.scrollLeft += e.deltaY;
            }
        };
        el.addEventListener("wheel", handler, { passive: false });
        return () => el.removeEventListener("wheel", handler);
    }, []);

    // Center the "Now" needle on mount
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        requestAnimationFrame(() => {
            el.scrollLeft = todayX - el.clientWidth / 2;
        });
    }, [todayX]);

    const dayTicks = useMemo(() => {
        const ticks: number[] = [];
        let c = startOfDayMs(minTs);
        while (c <= maxTs) {
            ticks.push(c);
            c += DAY_MS;
        }
        return ticks;
    }, [minTs, maxTs]);

    const STRATEGY_COLORS: Record<string, string> = {
        "Habit Builder": "#7dd3fc",
        "Routine Rescuer": "#c4b5fd",
    };
    const stratColor = (s: string) => STRATEGY_COLORS[s] ?? "#e2e8f0";

    return (
        <div
            className="rounded-xl border border-white/[0.08] overflow-hidden"
            style={{ background: "#13131a" }}
        >
            {/* Legend */}
            <div className="flex items-center gap-5 px-5 py-3 border-b border-white/[0.06]">
                <div
                    className="flex items-center gap-4 text-[11px] tracking-wide"
                    style={{ color: "rgba(255,255,255,0.32)" }}
                >
                    <span className="flex items-center gap-1.5">
                        <span
                            className="inline-block w-1.5 h-1.5 rounded-full"
                            style={{ background: "rgba(255,255,255,0.28)" }}
                        />
                        Sent
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span
                            className="inline-block w-1.5 h-1.5 rounded-full"
                            style={{ background: "#7dd3fc", opacity: 0.75 }}
                        />
                        Queued
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span
                            className="inline-block w-1.5 h-1.5 rounded-full"
                            style={{ background: "#4ade80", opacity: 0.8 }}
                        />
                        Converted
                    </span>
                </div>
                <span className="ml-auto text-[11px]" style={{ color: "rgba(255,255,255,0.18)" }}>
                    Scroll to navigate
                </span>
            </div>

            {/* Timeline scroll area */}
            <div className="relative" style={{ height: CHART_H }}>
                <div
                    ref={containerRef}
                    className="overflow-x-auto thin-h-scroll"
                    style={{ height: CHART_H }}
                >
                    {/* Scrollable canvas — needle and events live in here */}
                    <div style={{ position: "relative", width: chartWidth, height: CHART_H }}>

                        {/* Day grid verticals */}
                        {dayTicks.map((ts) => (
                            <div
                                key={`grid-${ts}`}
                                style={{
                                    position: "absolute",
                                    left: xFor(ts),
                                    top: 0,
                                    width: 1,
                                    height: CHART_H,
                                    background:
                                        ts === todayDay
                                            ? "rgba(251,191,36,0.1)"
                                            : "rgba(255,255,255,0.035)",
                                    pointerEvents: "none",
                                }}
                            />
                        ))}

                        {/* Horizontal axis */}
                        <div
                            style={{
                                position: "absolute",
                                left: 0,
                                top: AXIS_Y,
                                width: chartWidth,
                                height: 1,
                                background: "rgba(255,255,255,0.1)",
                                pointerEvents: "none",
                            }}
                        />

                        {/* Day labels — sit just below the axis */}
                        {dayTicks.map((ts) => {
                            const isToday = ts === todayDay;
                            return (
                                <div
                                    key={`lbl-${ts}`}
                                    style={{
                                        position: "absolute",
                                        left: xFor(ts) + 5,
                                        top: AXIS_Y + 7,
                                        fontSize: 10,
                                        fontWeight: isToday ? 600 : 400,
                                        color: isToday
                                            ? "rgba(251,191,36,0.6)"
                                            : "rgba(255,255,255,0.2)",
                                        whiteSpace: "nowrap",
                                        pointerEvents: "none",
                                        letterSpacing: "0.03em",
                                    }}
                                >
                                    {dateFormatter.format(ts)}
                                </div>
                            );
                        })}

                        {/* "Now" needle — positioned inside the scroll content, not the viewport */}
                        <div
                            style={{
                                position: "absolute",
                                left: todayX,
                                top: 0,
                                width: 1.5,
                                height: CHART_H,
                                background: "rgba(251,191,36,0.65)",
                                pointerEvents: "none",
                                zIndex: 10,
                            }}
                        >
                            <div
                                style={{
                                    position: "absolute",
                                    top: 7,
                                    left: "50%",
                                    transform: "translateX(-50%)",
                                    background: "rgba(251,191,36,0.88)",
                                    color: "rgba(0,0,0,0.75)",
                                    fontSize: 8,
                                    fontWeight: 700,
                                    letterSpacing: "0.12em",
                                    textTransform: "uppercase",
                                    padding: "2px 5px",
                                    borderRadius: 3,
                                    whiteSpace: "nowrap",
                                }}
                            >
                                Now
                            </div>
                        </div>

                        {/* Event markers */}
                        {timelineData.map((event, idx) => {
                            const x = xFor(event.timestamp);
                            const isQueued = event.status === "queued";
                            const color = stratColor(event.strategy);
                            const isHovered = hoveredId === event.id;
                            const stemLen = STEM_LENGTHS[idx % 2 as 0 | 1];

                            // Queued → above axis; Sent → below axis
                            const stemTop = isQueued ? AXIS_Y - stemLen : AXIS_Y;
                            const pillTop = isQueued
                                ? AXIS_Y - stemLen - PILL_H
                                : AXIS_Y + stemLen;

                            // Tooltip appears between pill and axis (away from edge)
                            const tooltipTop = isQueued
                                ? pillTop + PILL_H + 6
                                : pillTop - 6 - 72;

                            const dotColor = event.didOrder
                                ? "#4ade80"
                                : isQueued
                                    ? color
                                    : "rgba(255,255,255,0.32)";

                            return (
                                <div key={event.id}>
                                    {/* Stem */}
                                    <div
                                        style={{
                                            position: "absolute",
                                            left: x,
                                            top: stemTop,
                                            width: 1,
                                            height: stemLen,
                                            background: isQueued
                                                ? `${color}55`
                                                : "rgba(255,255,255,0.12)",
                                            pointerEvents: "none",
                                        }}
                                    />

                                    {/* Axis dot */}
                                    <div
                                        style={{
                                            position: "absolute",
                                            left: x - 3,
                                            top: AXIS_Y - 3,
                                            width: 6,
                                            height: 6,
                                            borderRadius: "50%",
                                            background: dotColor,
                                            zIndex: 2,
                                            pointerEvents: "none",
                                            ...(event.didOrder
                                                ? { boxShadow: "0 0 6px rgba(74,222,128,0.5)" }
                                                : {}),
                                        }}
                                    />

                                    {/* Pill card */}
                                    <div
                                        onMouseEnter={() => setHoveredId(event.id)}
                                        onMouseLeave={() => setHoveredId(null)}
                                        style={{
                                            position: "absolute",
                                            left: x - PILL_W / 2,
                                            top: pillTop,
                                            width: PILL_W,
                                            height: PILL_H,
                                            background: isHovered
                                                ? isQueued
                                                    ? `${color}22`
                                                    : "rgba(255,255,255,0.09)"
                                                : isQueued
                                                    ? `${color}0d`
                                                    : "rgba(255,255,255,0.04)",
                                            border: `1px solid ${event.didOrder
                                                ? "rgba(74,222,128,0.35)"
                                                : isQueued
                                                    ? `${color}45`
                                                    : "rgba(255,255,255,0.09)"
                                                }`,
                                            borderRadius: 7,
                                            padding: "5px 8px",
                                            cursor: "default",
                                            zIndex: isHovered ? 20 : 3,
                                            transition: "background 0.12s, border-color 0.12s",
                                            overflow: "hidden",
                                        }}
                                    >
                                        <div
                                            style={{
                                                fontSize: 10,
                                                fontWeight: 600,
                                                color: event.didOrder
                                                    ? "#4ade80"
                                                    : isQueued
                                                        ? color
                                                        : "rgba(255,255,255,0.45)",
                                                overflow: "hidden",
                                                textOverflow: "ellipsis",
                                                whiteSpace: "nowrap",
                                                lineHeight: 1.4,
                                            }}
                                        >
                                            {event.customer}
                                        </div>
                                        <div
                                            style={{
                                                fontSize: 9,
                                                color: "rgba(255,255,255,0.22)",
                                                overflow: "hidden",
                                                textOverflow: "ellipsis",
                                                whiteSpace: "nowrap",
                                                lineHeight: 1.4,
                                            }}
                                        >
                                            {event.strategy}
                                        </div>
                                    </div>

                                    {/* Hover tooltip */}
                                    {isHovered && (
                                        <div
                                            style={{
                                                position: "absolute",
                                                left: x,
                                                top: tooltipTop,
                                                transform: "translateX(-50%)",
                                                background: "rgba(8,8,12,0.97)",
                                                border: "1px solid rgba(255,255,255,0.12)",
                                                borderRadius: 9,
                                                padding: "8px 12px",
                                                zIndex: 50,
                                                pointerEvents: "none",
                                                minWidth: 152,
                                                whiteSpace: "nowrap",
                                                boxShadow: "0 6px 24px rgba(0,0,0,0.6)",
                                            }}
                                        >
                                            <div
                                                style={{
                                                    fontSize: 12,
                                                    fontWeight: 600,
                                                    color: "#fff",
                                                    marginBottom: 2,
                                                }}
                                            >
                                                {event.customer}
                                            </div>
                                            <div style={{ fontSize: 10, color: color, marginBottom: 4 }}>
                                                {event.strategy}
                                            </div>
                                            <div
                                                style={{ fontSize: 10, color: "rgba(255,255,255,0.35)" }}
                                            >
                                                {dateTimeFormatter.format(event.timestamp)}
                                            </div>
                                            <div
                                                style={{
                                                    fontSize: 10,
                                                    marginTop: 4,
                                                    color: event.didOrder
                                                        ? "#4ade80"
                                                        : isQueued
                                                            ? "rgba(125,211,252,0.8)"
                                                            : "rgba(255,255,255,0.32)",
                                                }}
                                            >
                                                {event.didOrder
                                                    ? "✓ Converted"
                                                    : isQueued
                                                        ? "Scheduled"
                                                        : "Sent — no order"}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Fade edges to indicate scrollable content */}
                <div
                    className="pointer-events-none absolute inset-y-0 left-0 w-10 z-10"
                    style={{
                        background: "linear-gradient(to right, #13131a, transparent)",
                    }}
                />
                <div
                    className="pointer-events-none absolute inset-y-0 right-0 w-10 z-10"
                    style={{
                        background: "linear-gradient(to left, #13131a, transparent)",
                    }}
                />
            </div>
        </div>
    );
}
