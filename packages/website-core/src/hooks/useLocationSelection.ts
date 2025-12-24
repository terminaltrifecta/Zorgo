import { useEffect } from "react";
import { LocationStore } from "@zorgo";
import type { Location } from "@zorgo/universal/interfaces";

export interface UseLocationSelectionReturn {
  locations: Location[];
  selectedLocation: Location | null;
  setSelectedLocation: (location: Location) => void;
  shouldShowModal: boolean;
}

export function useLocationSelection(requireLocation: boolean = true): UseLocationSelectionReturn {
  const locations = LocationStore((state) => state.locations);
  const selectedLocation = LocationStore((state) => state.selectedLocation);
  const setSelectedLocation = LocationStore((state) => state.setSelectedLocation);
  const getLocations = LocationStore((state) => state.fetchLocations);

  const shouldShowModal = requireLocation && (!selectedLocation || selectedLocation.location_id === 0);

  useEffect(() => {
    if (shouldShowModal && locations.length === 0) {
      getLocations();
    }
  }, [shouldShowModal, locations.length, getLocations]);

  return {
    locations,
    selectedLocation,
    setSelectedLocation,
    shouldShowModal,
  };
}

