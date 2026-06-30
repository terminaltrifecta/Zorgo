"use client";

import { FilterChip } from "./FilterChip";
import { FilterMenu } from "./FilterMenu";
import { SearchInput } from "./SearchInput";
import { useFilters } from "./useFilters";
import type { FilterAxis, TextAxis } from "./types";

type Props = {
    axes: FilterAxis[];
};

/**
 * Generalized filter bar.
 * - text axes render inline as a search input (one on the right)
 * - other axes render as removable chips
 * - "+ Filter" exposes inactive axes
 * - URL-synced via useFilters; scope axes (persist: true) carry across navigation
 */
export function FilterBar({ axes }: Props) {
    const { values, setValue } = useFilters(axes);

    const textAxes = axes.filter((a): a is TextAxis => a.type === "text");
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
