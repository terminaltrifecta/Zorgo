"use client";

import { FilterChip } from "./FilterChip";
import { FilterMenu } from "./FilterMenu";
import { SearchInput } from "./SearchInput";
import type { FilterAxis } from "./types";
import type { useFilters } from "./useFilters";

type Props = {
    axes: FilterAxis[];
    filters: ReturnType<typeof useFilters>;
};

export function FilterBar({ axes, filters }: Props) {
    const { values, setValue } = filters;

    const textAxes = axes.filter((a): a is Extract<FilterAxis, { type: "text" }> => a.type === "text");
    const chipAxes = axes.filter((a) => a.type !== "text");

    const activeChips = chipAxes.filter((a) => values[a.key] != null);
    const inactiveChips = chipAxes.filter((a) => values[a.key] == null);

    return (
        <div className="flex flex-wrap items-center gap-2">
            {activeChips.map((axis) => (
                <FilterChip
                    key={axis.key}
                    axis={axis}
                    value={values[axis.key]}
                    onChange={(v) => setValue(axis.key, v)}
                />
            ))}

            <FilterMenu axes={inactiveChips} onChoose={setValue} />

            {textAxes.length > 0 ? (
                <div className="ml-auto flex items-center gap-2">
                    {textAxes.map((axis) => (
                        <SearchInput
                            key={axis.key}
                            axis={axis}
                            value={values[axis.key]}
                            onChange={(v) => setValue(axis.key, v)}
                        />
                    ))}
                </div>
            ) : null}
        </div>
    );
}
