import { supabase } from "./supabase/client";
import { PerformanceTimeseriesDataPoint } from "./utils";

export interface Location {
  location_id: number;
  location_name: string;
}

export async function getLocations(franchiseId: number): Promise<Location[] | null> {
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
  const { data, error } = await supabase.rpc(
    "get_performance_timeseries",
    {
      p_franchise_id: franchiseId,
      p_location_id: locationId || null,
      p_start_date: startDate,
      p_end_date: endDate,
      p_interval: interval,
    }
  );

  if (error) {
    console.error(
      `Error fetching performance data for location ${locationId}:`,
      error.message
    );
    return null;
  }

  return data as PerformanceTimeseriesDataPoint[] | null;
}