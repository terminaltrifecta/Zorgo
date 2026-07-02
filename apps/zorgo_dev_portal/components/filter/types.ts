import { subMinutes, subHours, subDays } from "date-fns";

// ----- Axis definitions -----

type Common = { key: string; label: string; persist?: boolean };

export type FilterAxis =
    | (Common & { type: "select"; options: FilterOption[] })
    | (Common & { type: "multi";  options: FilterOption[] })
    | (Common & { type: "time";   presets?: TimePreset[] })
    | (Common & { type: "text";   placeholder?: string })
    | (Common & { type: "bool" });

export type FilterOption = { value: string; label: string };

/** Raw URL-serialized values, keyed by axis key. */
export type FilterValues = Record<string, string | undefined>;

// ----- Time presets -----

export type TimePreset = FilterOption & { resolve: () => { from: Date; to: Date } };

export const TIME_PRESETS: TimePreset[] = [
    { value: "15m", label: "Last 15 min",   resolve: () => ({ from: subMinutes(new Date(), 15), to: new Date() }) },
    { value: "1h",  label: "Last 1 hour",   resolve: () => ({ from: subHours(new Date(), 1),   to: new Date() }) },
    { value: "6h",  label: "Last 6 hours",  resolve: () => ({ from: subHours(new Date(), 6),   to: new Date() }) },
    { value: "24h", label: "Last 24 hours", resolve: () => ({ from: subHours(new Date(), 24),  to: new Date() }) },
    { value: "7d",  label: "Last 7 days",   resolve: () => ({ from: subDays(new Date(), 7),    to: new Date() }) },
];

// ----- Time value parse / serialize -----

const TIME_RANGE_RE = /^from:(\d+),to:(\d+)$/;

/** Always returns { from, to } regardless of preset vs. explicit range. */
export function parseTimeValue(raw: string, presets: TimePreset[] = TIME_PRESETS): { from: Date; to: Date } | null {
    const range = TIME_RANGE_RE.exec(raw);
    if (range) return { from: new Date(Number(range[1])), to: new Date(Number(range[2])) };
    return presets.find((p) => p.value === raw)?.resolve() ?? null;
}

export function serializeTimeRange(from: Date, to: Date): string {
    return `from:${from.getTime()},to:${to.getTime()}`;
}

// ----- Display formatting -----

/** Label for multi-select: "A, B +N" truncation. */
export function formatMultiValue(options: FilterOption[], raw: string): string {
    const parts = raw.split(",").filter(Boolean);
    if (!parts.length) return "—";
    const labels = parts.map((p) => options.find((o) => o.value === p)?.label ?? p);
    return labels.length <= 2 ? labels.join(", ") : `${labels[0]}, ${labels[1]} +${labels.length - 2}`;
}
