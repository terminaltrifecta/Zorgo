"use client";

import { useEffect } from "react";
import { useFilterStore, ALL_AXES } from "@/store/FilterStore";
import { useLocationStore } from "@zorgo/universal/store/LocationStore";
import { FilterChip } from "./FilterChip";
import { SearchInput } from "./SearchInput";
import { TIME_PRESETS } from "./types";
import type { FilterAxis } from "./types";

type Props = { axes: string[]; axisOverrides?: Record<string, Partial<FilterAxis>> };

export function FilterBar({ axes: keys, axisOverrides }: Props) {
    const { values, setValue } = useFilterStore();
    const franchises = useLocationStore((s) => s.franchises);
    const locations  = useLocationStore((s) => s.locations);

    // Location options are scoped to the selected franchise (a location belongs to one franchise).
    const scopedLocations = values.franchise
        ? locations.filter((l) => String(l.franchise_id) === values.franchise)
        : locations;

    // If the franchise changes to one that doesn't contain the selected location, drop it.
    useEffect(() => {
        if (values.location && !scopedLocations.some((l) => String(l.location_id) === values.location)) {
            setValue("location", undefined);
        }
    }, [values.franchise]); // eslint-disable-line react-hooks/exhaustive-deps

    const enrichedAxes: Record<string, FilterAxis> = {
        ...ALL_AXES,
        franchise: { ...ALL_AXES.franchise, options: franchises.map((f) => ({ value: String(f.franchise_id), label: f.name })) },
        location:  { ...ALL_AXES.location,  options: scopedLocations.map((l) => ({ value: String(l.location_id), label: l.name })) },
        ...Object.fromEntries(
            Object.entries(axisOverrides ?? {}).map(([k, v]) => [k, { ...ALL_AXES[k], ...v }])
        ),
    };

    function handleChange(key: string, raw: string | null) {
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

    const textKeys = keys.filter((k) => enrichedAxes[k]?.type === "text");
    const chipKeys = keys.filter((k) => enrichedAxes[k]?.type !== "text" && enrichedAxes[k] != null);
    // Selected axes first, then unselected. Array.sort is stable, so original order holds within each group.
    const orderedChipKeys = [...chipKeys].sort((a, b) => Number(values[a] == null) - Number(values[b] == null));

    return (
        <div className="flex flex-wrap items-center gap-2">
            {orderedChipKeys.map((key) => {
                const axis = enrichedAxes[key];
                if (!axis) return null;
                return (
                    <FilterChip
                        key={key}
                        axis={axis}
                        value={values[key]}
                        onChange={(v) => handleChange(key, v)}
                    />
                );
            })}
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
