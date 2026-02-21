"use client";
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
  const franchiseId = LocationStore((state) => state.franchiseId);
  const setSelectedLocation = LocationStore((state) => state.setSelectedLocation);
  const getLocations = LocationStore((state) => state.fetchLocations);

  // Filter locations by current franchise and validate selectedLocation
  const filteredLocations = locations.filter(loc => loc.franchise_id === franchiseId);
  const validatedSelectedLocation = selectedLocation?.location_id &&
    selectedLocation.franchise_id === franchiseId
    ? selectedLocation
    : null;

  const shouldShowModal = requireLocation && (!validatedSelectedLocation || validatedSelectedLocation.location_id === 0);

  useEffect(() => {
    if (shouldShowModal && filteredLocations.length === 0) {
      getLocations();
    }
  }, [shouldShowModal, filteredLocations.length, getLocations]);

  return {
    locations: filteredLocations,
    selectedLocation: validatedSelectedLocation,
    setSelectedLocation,
    shouldShowModal,
  };
}

