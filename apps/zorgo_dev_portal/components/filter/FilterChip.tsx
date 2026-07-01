"use client";

import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { Xmark } from "iconoir-react";
import { format } from "date-fns";
import { AxisEditor } from "./AxisEditor";
import { DEFAULT_TIME_PRESETS, type FilterAxis, type FilterOption } from "./types";

type Props = {
    axis: FilterAxis;
    value: string | undefined;
    onChange: (value: string | null) => void;
};

/** Active filter rendered as a removable chip. Click body to edit; click X to clear. */
export function FilterChip({ axis, value, onChange }: Props) {
    const display = formatValue(axis, value);

    // bool axis: no editor needed, the chip's presence IS the "on" state
    if (axis.type === "bool") {
        return (
            <div className="inline-flex items-center gap-1 rounded-full border border-faintWhite bg-lighterBg pl-3 pr-1 text-sm text-white">
                <span className="text-white/60">{axis.label}</span>
                <button
                    type="button"
                    onClick={() => onChange(null)}
                    className="rounded-full p-1 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
                    aria-label={`Remove ${axis.label}`}
                >
                    <Xmark className="h-3 w-3" />
                </button>
            </div>
        );
    }

    return (
        <Popover className="relative inline-flex">
            <div className="inline-flex items-center gap-1 rounded-full border border-faintWhite bg-lighterBg pl-3 pr-1 text-sm text-white">
                <PopoverButton className="flex items-center gap-1.5 py-1 outline-none">
                    <span className="text-white/60">{axis.label}:</span>
                    <span className="font-medium">{display}</span>
                </PopoverButton>
                <button
                    type="button"
                    onClick={() => onChange(null)}
                    className="rounded-full p-1 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
                    aria-label={`Remove ${axis.label}`}
                >
                    <Xmark className="h-3 w-3" />
                </button>
            </div>
            <PopoverPanel
                anchor={{ to: "bottom start", gap: 4 }}
                className="z-50 rounded-xl border border-faintWhite bg-lighterBg p-2 shadow-xl outline-none"
            >
                {({ close }) => (
                    <AxisEditor
                        axis={axis}
                        value={value}
                        onChange={(next) => {
                            onChange(next);
                            // single-value axes close on pick; multi keeps open
                            if (axis.type !== "multi") close();
                        }}
                    />
                )}
            </PopoverPanel>
        </Popover>
    );
}

function formatValue(axis: FilterAxis, value: string | undefined): string {
    if (!value) return "—";
    if (axis.type === "multi") {
        const parts = value.split(",").filter(Boolean);
        if (parts.length === 0) return "—";
        const labels = parts.map((p) => findLabel(axis.options, p));
        return labels.length <= 2
            ? labels.join(", ")
            : `${labels[0]}, ${labels[1]} +${labels.length - 2}`;
    }
    if (axis.type === "select") return findLabel(axis.options, value);
    if (axis.type === "time") {
        if (value.startsWith("from:")) {
            const m = /^from:(\d+),to:(\d+)$/.exec(value);
            if (m) {
                const fmt = (ms: string) => format(Number(ms), "h:mm a");
                return `${fmt(m[1]!)} – ${fmt(m[2]!)}`;
            }
        }
        const presets = axis.presets ?? DEFAULT_TIME_PRESETS;
        return findLabel(presets, value);
    }
    if (axis.type === "text") return value;
    return value;
}

function findLabel(options: FilterOption[], value: string): string {
    return options.find((o) => o.value === value)?.label ?? value;
}
