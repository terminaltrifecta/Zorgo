// website-core/src/hooks/useLocation.ts

"use client";

import { useCallback, useMemo } from "react";
import { LocationStore } from "@zorgo/universal/store";

export function useLocation(requireLocation: boolean = true) {
	const locations = LocationStore((state) => state.locations);
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const franchiseId = LocationStore((state) => state.franchiseId);
	const setSelectedLocation = LocationStore((state) => state.setSelectedLocation);
	const fetchLocations = LocationStore((state) => state.fetchLocations);
	const isOpen = LocationStore((state) => state.isOpen);
	const fetchLocationClosures = LocationStore((state) => state.fetchLocationClosures);

	const refreshOrderingAvailability = useCallback(() => {
		void fetchLocationClosures();
	}, [fetchLocationClosures]);

	const validatedSelectedLocation =
		selectedLocation?.location_id &&
			selectedLocation.franchise_id === franchiseId
			? selectedLocation
			: null;

	const filteredLocations = useMemo(
		() =>
			franchiseId != null
				? locations.filter((loc) => loc.franchise_id === franchiseId)
				: locations,
		[franchiseId, locations],
	);

	const shouldShowLocationModal =
		requireLocation &&
		(!validatedSelectedLocation || validatedSelectedLocation.location_id === 0);

	return {
		locations: filteredLocations,
		selectedLocation: validatedSelectedLocation ?? null,
		setSelectedLocation,
		loadLocations: fetchLocations,
		shouldShowLocationModal,
		/** Selected location accepts orders now (hours, force_close, location_closures.orders_closed). */
		isOpen,
		/** Refetch `location_closures` and recompute `isOpen` (e.g. after long-lived tab). */
		refreshOrderingAvailability: refreshOrderingAvailability,
	};
}
