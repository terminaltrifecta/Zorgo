import {
    addYears,
    endOfDay,
    endOfMonth,
    endOfWeek,
    endOfYear,
    startOfDay,
    startOfMonth,
    startOfWeek,
    startOfYear,
} from "date-fns";
import type { MetricComparison, MetricId } from "@zorgo/universal/schemas";
import type { MetricRequestParams } from "@zorgo/universal/store/TelemetryStore";

export const TIME_PRESETS = [
    { key: "today", label: "Today" },
    { key: "week", label: "This Week" },
    { key: "month", label: "This Month" },
    { key: "year", label: "This Year" },
    { key: "allTime", label: "All Time" },
] as const;

export type TimePresetKey = (typeof TIME_PRESETS)[number]["key"];

export type MetricFormat = "currency" | "integer" | "number";
export type Aggregate = "sum" | "mean" | "count";

export function getPresetRange(key: TimePresetKey): {
    start: Date;
    end: Date;
} {
    const now = new Date();
    switch (key) {
        case "today":
            return { start: startOfDay(now), end: endOfDay(now) };
        case "week":
            return { start: startOfWeek(now), end: endOfWeek(now) };
        case "month":
            return { start: startOfMonth(now), end: endOfMonth(now) };
        case "year":
            return { start: startOfYear(now), end: endOfYear(now) };
        case "allTime":
            return {
                start: startOfYear(new Date(0)),
                end: endOfYear(addYears(now, 100)),
            };
    }
}

export function buildMetricRequestParams(
    metricId: MetricId,
    startDate: Date,
    endDate: Date,
    franchiseId: number,
    locationId: number[],
    comparison = true,
): MetricRequestParams {
    return {
        metricId,
        franchiseId,
        locationId: locationId.length ? locationId : undefined,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        groupSize: "day",
        comparison: comparison ? "previous_period" : "none",
        timezone: "UTC",
        page: 1,
        pageSize: 50,
    };
}

export function formatMetricValue(
    value: number,
    format: MetricFormat,
): string {
    if (format === "currency") return `$${(value / 100).toFixed(2)}`;
    if (format === "integer") return Math.round(value).toLocaleString();
    return value.toFixed(1);
}

export function formatDelta(value: number, format: MetricFormat): string {
    if (format === "currency") {
        const abs = Math.abs(value);
        const sign = value >= 0 ? "+" : "-";
        return `${sign}$${(abs / 100).toFixed(2)}`;
    }
    const sign = value >= 0 ? "+" : "";
    if (format === "integer") return `${sign}${Math.round(value)}`;
    return `${sign}${value.toFixed(1)}`;
}

export function formatCell(
    value: string | number | boolean | null | undefined,
    dataType?: string,
): string {
    if (value === null || value === undefined) return "—";
    if (dataType === "currency") {
        const n = Number(value);
        return Number.isNaN(n) ? String(value) : `$${(n / 100).toFixed(2)}`;
    }
    if (dataType === "integer" || dataType === "number") {
        const n = Number(value);
        return Number.isNaN(n) ? String(value) : n.toLocaleString();
    }
    return String(value);
}

export function aggregatePoints(
    points: { value: number }[],
    agg: Aggregate,
): number {
    if (!points?.length) return 0;
    if (agg === "sum") return points.reduce((sum, point) => sum + point.value, 0);
    if (agg === "mean") {
        const sum = points.reduce((total, point) => total + point.value, 0);
        return sum / points.length;
    }
    return points.length;
}

export function getComparisonDisplay(
    comparison: MetricComparison | null | undefined,
    format: MetricFormat,
) {
    if (!comparison?.delta) {
        return {
            percentageChange: 0,
            formattedChange: "0",
            isUp: false,
            isDown: false,
        };
    }

    const { percent, absolute } = comparison.delta;
    return {
        percentageChange: percent,
        formattedChange: formatDelta(absolute, format),
        isUp: percent > 0,
        isDown: percent < 0,
    };
}
