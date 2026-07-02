"use client";

import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { Xmark } from "iconoir-react";
import { format } from "date-fns";
import { AxisEditor } from "./AxisEditor";
import { TIME_PRESETS, parseTimeValue, formatMultiValue, type FilterAxis } from "./types";

type Props = {
    axis: FilterAxis;
    value: string | undefined;
    onChange: (value: string | null) => void;
};

/** Active filter rendered as a removable chip. Click body to edit; click X to clear. */
export function FilterChip({ axis, value, onChange }: Props) {
    const display = formatDisplay(axis, value);

    // bool axis: no editor needed, the chip's presence IS the "on" state
    if (axis.type === "bool") {
        return (
            <div className="inline-flex items-center gap-2 rounded-full border border-faintWhite bg-lighterBg pl-3 pr-1 text-sm text-white">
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
            <div className="inline-flex items-center gap-2 rounded-full border border-faintWhite bg-lighterBg pl-3 pr-1 text-sm text-white">
                <PopoverButton className="flex items-center gap-2 py-1 outline-none">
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

function formatDisplay(axis: FilterAxis, value: string | undefined): string {
    if (!value) return "—";
    if (axis.type === "multi") return formatMultiValue(axis.options, value);
    if (axis.type === "select") return axis.options.find((o) => o.value === value)?.label ?? value;
    if (axis.type === "time") {
        const parsed = parseTimeValue(value, axis.presets ?? TIME_PRESETS);
        if (!parsed) return value;
        const presetLabel = (axis.presets ?? TIME_PRESETS).find((p) => p.value === value)?.label;
        return presetLabel ?? `${format(parsed.from, "h:mm a")} – ${format(parsed.to, "h:mm a")}`;
    }
    return value;
}
