"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Location } from "@zorgo/universal/interfaces";

function cn(...parts: Array<string | undefined>) {
	return parts.filter(Boolean).join(" ");
}

function searchableText(location: Location) {
	return `${location.name} ${location.address ?? ""}`.toLowerCase();
}

/** Rank: 0 = starts-with, 1 = includes, 2 = no match. Lower is better. */
function matchRank(location: Location, query: string): number {
	const text = searchableText(location);
	const q = query.trim().toLowerCase();
	if (!q) return 0;
	if (text.startsWith(q) || location.name.toLowerCase().startsWith(q)) {
		return 0;
	}
	if (text.includes(q)) return 1;
	return 2;
}

function rankLocations(
	locations: Location[],
	query: string,
	selectedLocationId?: number | null,
): Location[] {
	const q = query.trim();
	const sorted = q
		? [...locations].sort((a, b) => {
				const rankDiff = matchRank(a, q) - matchRank(b, q);
				if (rankDiff !== 0) return rankDiff;
				return a.name.localeCompare(b.name);
			})
		: [...locations];

	if (selectedLocationId == null) return sorted;

	const selectedIndex = sorted.findIndex(
		(location) => location.location_id === selectedLocationId,
	);
	if (selectedIndex <= 0) return sorted;

	const [selected] = sorted.splice(selectedIndex, 1);
	if (!selected) return sorted;
	return [selected, ...sorted];
}

/** Per-slot Tailwind classes for the find-location layout. */
export type FindLocationItemClasses = Partial<{
	baseContainer: string;
	searchContainer: string;
	searchIcon: string;
	searchInput: string;
	noMatchesMessage: string;
	emptyMessage: string;
	list: string;
	locationButton: string;
	locationButtonSelected: string;
	locationButtonUnselected: string;
	locationName: string;
	locationAddress: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeFindLocationItemClasses}.
 */
export const FIND_LOCATION_DEFAULT_ITEM_CLASSES: Required<FindLocationItemClasses> =
	{
		baseContainer: "flex flex-col gap-6",
		searchContainer: "relative flex items-center",
		searchIcon:
			"absolute left-4 h-5 w-5 text-foreground opacity-50 pointer-events-none",
		searchInput:
			"w-full rounded-xl bg-background-recessed opacity-75 py-3 pl-12 pr-4 text-lg text-foreground placeholder:opacity-50 outline-none focus:opacity-100 transition-all duration-300",
		noMatchesMessage: "text-center opacity-75 text-sm",
		emptyMessage: "text-center opacity-75 py-8",
		list: "flex flex-col gap-3",
		locationButton:
			"flex flex-col gap-1 p-4 rounded-xl border-2 border-foreground/[15%] text-left cursor-pointer hover:translate-x-1 transition-all duration-300 w-full",
		locationButtonSelected: "bg-background-elevated",
		locationButtonUnselected: "bg-background-recessed",
		locationName: "text-lg font-semibold text-foreground",
		locationAddress: "text-base opacity-75 whitespace-pre-line",
	};

export function mergeFindLocationItemClasses(
	overrides?: FindLocationItemClasses,
) {
	const d = FIND_LOCATION_DEFAULT_ITEM_CLASSES;
	return {
		baseContainer: cn(d.baseContainer, overrides?.baseContainer),
		searchContainer: cn(d.searchContainer, overrides?.searchContainer),
		searchIcon: cn(d.searchIcon, overrides?.searchIcon),
		searchInput: cn(d.searchInput, overrides?.searchInput),
		noMatchesMessage: cn(d.noMatchesMessage, overrides?.noMatchesMessage),
		emptyMessage: cn(d.emptyMessage, overrides?.emptyMessage),
		list: cn(d.list, overrides?.list),
		locationButton: cn(d.locationButton, overrides?.locationButton),
		locationButtonSelected: cn(
			d.locationButtonSelected,
			overrides?.locationButtonSelected,
		),
		locationButtonUnselected: cn(
			d.locationButtonUnselected,
			overrides?.locationButtonUnselected,
		),
		locationName: cn(d.locationName, overrides?.locationName),
		locationAddress: cn(d.locationAddress, overrides?.locationAddress),
	};
}

export function FindLocation({
	locations,
	selectedLocation,
	onSelect,
	itemClasses,
}: {
	locations: Location[];
	selectedLocation?: Location | null;
	onSelect: (location: Location) => void;
	itemClasses?: FindLocationItemClasses;
}) {
	const [query, setQuery] = useState("");
	const slots = mergeFindLocationItemClasses(itemClasses);

	const ranked = useMemo(
		() => rankLocations(locations, query, selectedLocation?.location_id),
		[locations, query, selectedLocation?.location_id],
	);

	const trimmedQuery = query.trim();
	const noMatches =
		trimmedQuery.length > 0 &&
		locations.every((location) => matchRank(location, trimmedQuery) === 2);

	return (
		<div className={slots.baseContainer}>
			<div className={slots.searchContainer}>
				<Search className={slots.searchIcon} strokeWidth={2} />
				<input
					type="search"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					placeholder="Search by name or address"
					className={slots.searchInput}
					aria-label="Search locations"
				/>
			</div>

			{noMatches && (
				<p className={slots.noMatchesMessage}>
					No locations match &ldquo;{trimmedQuery}&rdquo;. Showing all
					locations anyway.
				</p>
			)}

			{ranked.length === 0 ? (
				<p className={slots.emptyMessage}>No locations available.</p>
			) : (
				<ul className={slots.list}>
					{ranked.map((location) => {
						const selected =
							selectedLocation?.location_id ===
							location.location_id;
						return (
							<li key={location.location_id}>
								<button
									type="button"
									onClick={() => onSelect(location)}
									aria-pressed={selected}
									className={cn(
										slots.locationButton,
										selected
											? slots.locationButtonSelected
											: slots.locationButtonUnselected,
									)}
								>
									<p className={slots.locationName}>
										{location.name}
									</p>
									{location.address && (
										<p className={slots.locationAddress}>
											{location.address}
										</p>
									)}
								</button>
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}
