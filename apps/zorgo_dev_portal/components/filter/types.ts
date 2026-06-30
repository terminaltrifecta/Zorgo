export type FilterOption = { value: string; label: string };

type Common = { key: string; label: string; persist?: boolean };

export type SelectAxis = Common & {
    type: "select";
    options: FilterOption[];
};

export type MultiAxis = Common & {
    type: "multi";
    options: FilterOption[];
};

export type TimeAxis = Common & {
    type: "time";
    presets?: FilterOption[];
};

export type TextAxis = Common & {
    type: "text";
    placeholder?: string;
};

export type BoolAxis = Common & { type: "bool" };

export type FilterAxis =
    | SelectAxis
    | MultiAxis
    | TimeAxis
    | TextAxis
    | BoolAxis;

/** Raw URL-serialized values, keyed by axis key. */
export type FilterValues = Record<string, string | undefined>;

export const DEFAULT_TIME_PRESETS: FilterOption[] = [
    { value: "15m", label: "Last 15 min" },
    { value: "1h", label: "Last 1 hour" },
    { value: "6h", label: "Last 6 hours" },
    { value: "24h", label: "Last 24 hours" },
    { value: "7d", label: "Last 7 days" },
];
