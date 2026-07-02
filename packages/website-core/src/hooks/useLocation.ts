// website-core/src/hooks/useLocation.ts

"use client";

import { useCallback, useMemo } from "react";
import { LocationStore } from "@zorgo/universal/store";

export function useLocation(requireLocation: boolean = true) {
	const locations = LocationStore((state) => state.locations);
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const franchises = LocationStore((state) => state.franchises);
	const setSelectedLocation = LocationStore((state) => state.setSelectedLocation);
	const getIsCurrentLocationOpen = LocationStore((state) => state.getIsCurrentLocationOpen);


	const filteredLocations = useMemo(
		() => {
			return locations.filter((l) => franchises.find((f) => f.franchise_id === l.franchise_id));
		}, [franchises, locations]);

	const shouldShowLocationModal = requireLocation && !selectedLocation;

	return {
		locations: filteredLocations,
		selectedLocation,
		setSelectedLocation,
		getIsCurrentLocationOpen,
		requireLocation,
		shouldShowLocationModal,
	};
}
