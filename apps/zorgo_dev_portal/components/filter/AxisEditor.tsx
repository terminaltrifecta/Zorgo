"use client";

import { Check } from "iconoir-react";
import { DEFAULT_TIME_PRESETS, type FilterAxis } from "./types";

type Props = {
    axis: FilterAxis;
    value: string | undefined;
    onChange: (value: string | null) => void;
};

/** Inline picker rendered inside a chip's popover. Auto-applies on click; no Apply button. */
export function AxisEditor({ axis, value, onChange }: Props) {
    if (axis.type === "select") {
        return (
            <OptionList
                options={axis.options}
                selected={value ? [value] : []}
                onPick={(v) => onChange(v)}
            />
        );
    }

    if (axis.type === "multi") {
        const selected = (value?.split(",") ?? []).filter(Boolean);
        return (
            <OptionList
                options={axis.options}
                selected={selected}
                multi
                onPick={(v) => {
                    const next = selected.includes(v)
                        ? selected.filter((s) => s !== v)
                        : [...selected, v];
                    onChange(next.length ? next.join(",") : null);
                }}
            />
        );
    }

    if (axis.type === "time") {
        const presets = axis.presets ?? DEFAULT_TIME_PRESETS;
        return (
            <OptionList
                options={presets}
                selected={value ? [value] : []}
                onPick={(v) => onChange(v)}
            />
        );
    }

    if (axis.type === "text") {
        return (
            <input
                autoFocus
                defaultValue={value ?? ""}
                placeholder={axis.placeholder}
                onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        const v = (e.target as HTMLInputElement).value.trim();
                        onChange(v || null);
                    }
                    if (e.key === "Escape") onChange(value ?? null);
                }}
                className="w-56 rounded-lg border border-faintWhite bg-darkerBg px-3 py-2 text-sm text-white outline-none placeholder:text-white/40 focus:border-white/60"
            />
        );
    }

    return null;
}

function OptionList({
    options,
    selected,
    multi,
    onPick,
}: {
    options: { value: string; label: string }[];
    selected: string[];
    multi?: boolean;
    onPick: (value: string) => void;
}) {
    return (
        <ul className="flex max-h-72 min-w-48 flex-col overflow-y-auto py-1">
            {options.map((opt) => {
                const isOn = selected.includes(opt.value);
                return (
                    <li key={opt.value}>
                        <button
                            type="button"
                            onClick={() => onPick(opt.value)}
                            className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm text-white/80 transition-colors hover:bg-white/5"
                        >
                            <span>{opt.label}</span>
                            {isOn ? (
                                <Check className="h-4 w-4 text-white/80" />
                            ) : multi ? (
                                <span className="h-4 w-4 rounded border border-faintWhite" />
                            ) : null}
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
