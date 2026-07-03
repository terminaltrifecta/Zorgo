"use client";

import { useFilterStore, AXES, type AxisKey } from "@/store/FilterStore";
import { useLocationStore } from "@zorgo/universal/store/LocationStore";
import { FilterChip } from "./FilterChip";
import { FilterMenu } from "./FilterMenu";
import { SearchInput } from "./SearchInput";
import { TIME_PRESETS } from "./types";
import type { FilterAxis } from "./types";

type Props = { axes: AxisKey[] };

export function FilterBar({ axes: keys }: Props) {
    const { values, setValue } = useFilterStore();
    const franchises = useLocationStore((s) => s.franchises);
    const locations  = useLocationStore((s) => s.locations);

    const enrichedAxes: Record<string, FilterAxis> = {
        ...AXES,
        franchise: { ...AXES.franchise, options: franchises.map((f) => ({ value: String(f.franchise_id), label: f.name })) },
        location:  { ...AXES.location,  options: locations.map((l)  => ({ value: String(l.location_id),  label: l.name  })) },
    };

    function handleChange(key: AxisKey, raw: string | null) {
        if (raw && enrichedAxes[key]?.type === "time") {
            const preset = TIME_PRESETS.find((p) => p.value === raw);
            if (preset) {
                const { from, to } = preset.resolve();
                setValue(key, `from:${from.getTime()},to:${to.getTime()}`);
                return;
            }
        }
        setValue(key, raw ?? undefined);
    }

    const textKeys     = keys.filter((k) => enrichedAxes[k]?.type === "text");
    const chipKeys     = keys.filter((k) => enrichedAxes[k]?.type !== "text");
    const activeKeys   = chipKeys.filter((k) => values[k] != null);
    const inactiveAxes = chipKeys
        .filter((k) => values[k] == null)
        .map((k) => enrichedAxes[k])
        .filter((a): a is FilterAxis => a != null);

    return (
        <div className="flex flex-wrap items-center gap-2">
            {activeKeys.map((key) => (
                <FilterChip
                    key={key}
                    axis={enrichedAxes[key]}
                    value={values[key]}
                    onChange={(v) => handleChange(key, v)}
                />
            ))}
            <FilterMenu axes={inactiveAxes} onChoose={(key, value) => handleChange(key as AxisKey, value)} />
            {textKeys.length > 0 && (
                <div className="ml-auto flex items-center gap-2">
                    {textKeys.map((key) => (
                        <SearchInput
                            key={key}
                            axis={enrichedAxes[key] as Extract<FilterAxis, { type: "text" }>}
                            value={values[key]}
                            onChange={(v) => handleChange(key, v)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
