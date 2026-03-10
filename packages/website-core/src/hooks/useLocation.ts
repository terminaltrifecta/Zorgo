// website-core/src/hooks/useLocation.ts

"use client";

import { LocationStore } from "@zorgo/universal/store";

export function useLocation(requireLocation: boolean = true) {
	const locations = LocationStore((state) => state.locations);
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const franchiseId = LocationStore((state) => state.franchiseId);
	const setSelectedLocation = LocationStore((state) => state.setSelectedLocation);
	const fetchLocations = LocationStore((state) => state.fetchLocations);

	const validatedSelectedLocation =
		selectedLocation?.location_id &&
			selectedLocation.franchise_id === franchiseId
			? selectedLocation
			: null;

	const filteredLocations =
		franchiseId != null
			? locations.filter((loc) => loc.franchise_id === franchiseId)
			: locations;

	const shouldShowLocationModal =
		requireLocation &&
		(!validatedSelectedLocation || validatedSelectedLocation.location_id === 0);

	return {
		locations: filteredLocations,
		selectedLocation: validatedSelectedLocation ?? null,
		setSelectedLocation,
		loadLocations: fetchLocations,
		shouldShowLocationModal,
	};
}
