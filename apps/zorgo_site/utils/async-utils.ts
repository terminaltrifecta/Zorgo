import { PerformanceTimeseriesDataPoint } from "./utils";
import { supabase } from "../lib/supabase";

export interface Location {
  location_id: number;
  location_name: string;
}

export interface UserFranchiseInfo {
  franchise_id: number;
  franchise_name: string;
  user_locations: Location[];
}

export async function getLocations(
  franchiseId: number
): Promise<Location[] | null> {
  const { data, error } = await supabase
    .from("locations")
    .select("location_id, location_name")
    .eq("franchise_id", franchiseId);

  if (error) {
    console.error(error);
  }
  return data;
}

export async function getPerformanceTimeseries(
  franchiseId: number,
  startDate: string,
  endDate: string,
  interval: string,
  locationId?: number | null
): Promise<PerformanceTimeseriesDataPoint[] | null> {
  const { data, error } = await supabase.rpc("get_performance_timeseries", {
    p_franchise_id: franchiseId,
    p_location_id: locationId || null,
    p_start_date: startDate,
    p_end_date: endDate,
    p_interval: interval,
  });

  if (error) {
    console.error(
      `Error fetching performance data for location ${locationId}:`,
      error.message
    );
    return null;
  }

  return data as PerformanceTimeseriesDataPoint[] | null;
}

export async function getUserFranchiseInfo(userId: string): Promise<UserFranchiseInfo | null> {
  type LocationWithFranchise = {
    location_id: number;
    location_name: string;
    franchise_id: number;
    franchise: {
      franchise_id: number;
      name: string;
    };
  };

  const { data, error } = await supabase
    .from("locations")
    .select(`
      location_id,
      location_name,
      franchise_id,
      franchise!inner (
        franchise_id,
        name
      )
    `)
    .eq("user_id", userId)
    .returns<LocationWithFranchise[]>();

  if (error) {
    console.error("Error fetching user franchise info:", error);
    return null;
  }

  if (!data || data.length === 0) {
    console.warn("No franchise information found for user:", userId);
    return null;
  }

  const firstLocation = data[0];
  if (!firstLocation) {
    console.error("No location data found for user:", userId);
    return null;
  }
  
  const franchise = firstLocation.franchise;

  const userLocations = data.map(location => ({
    location_id: location.location_id,
    location_name: location.location_name
  }));

  return {
    franchise_id: franchise.franchise_id,
    franchise_name: franchise.name,
    user_locations: userLocations
  };
}

export async function validateUserLocationAccess(userId: string, locationId: number): Promise<boolean> {
  const { data, error } = await supabase
    .from("locations")
    .select("location_id")
    .eq("user_id", userId)
    .eq("location_id", locationId)
    .single();

  if (error || !data) {
    return false;
  }

  return true;
}
