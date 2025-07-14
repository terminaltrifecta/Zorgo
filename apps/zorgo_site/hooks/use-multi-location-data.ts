import { useEffect, useState } from "react";
import { getPerformanceTimeseries } from "@/utils/async-utils";
import { 
  getDateRange, 
  getInterval, 
  transformTimeseriesData, 
  type ChartDataPoint
} from "@/utils/utils";

export function useMultiLocationData(timeRange: string, locationIds: number[]) {
  const [locationData, setLocationData] = useState<Record<number, ChartDataPoint[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchMultiLocationData() {
      if (locationIds.length === 0) {
        setLocationData({});
        setIsLoading(false);
        setError(null);
        return;
      }

      console.log(
        `DEBUG: Attempting to fetch performance data for locations [${locationIds.join(', ')}] (${timeRange})...`
      );

      const { startDate, endDate } = getDateRange(timeRange);
      const interval = getInterval(timeRange);
      const targetFranchiseId = 1;

      try {
        setIsLoading(true);
        setError(null);
        
        // Fetch data for each location using the shared utility function
        const locationDataPromises = locationIds.map(async (locationId) => {
          try {
            const data = await getPerformanceTimeseries(
              targetFranchiseId,
              startDate,
              endDate,
              interval,
              locationId
            );

            if (data && data.length > 0) {
              console.log(
                `DEBUG: Successfully fetched data for location ${locationId} (${timeRange}):`,
                data.length, "records"
              );
              const transformedData = transformTimeseriesData(data, timeRange);
              return { locationId, data: transformedData, success: true };
            } else {
              console.log(
                `DEBUG: No data found for location ${locationId} (${timeRange})`
              );
              return { locationId, data: [], success: true };
            }
          } catch (locationError) {
            console.error(
              `DEBUG: Error fetching data for location ${locationId}:`,
              locationError
            );
            return { locationId, data: [], success: false };
          }
        });

        const results = await Promise.all(locationDataPromises);
        
        // Check if any locations failed to fetch
        const failedLocations = results.filter(result => !result.success);
        if (failedLocations.length > 0) {
          const failedLocationIds = failedLocations.map(result => result.locationId);
          setError(`Failed to fetch data for locations: ${failedLocationIds.join(', ')}`);
        }
        
        // Convert array to record, including partial results
        const newLocationData: Record<number, ChartDataPoint[]> = {};
        results.forEach(({ locationId, data }) => {
          newLocationData[locationId] = data;
        });

        setLocationData(newLocationData);
      } catch (e) {
        console.error(
          "DEBUG: Client-side error during multi-location data fetch:",
          e
        );
        setError("Failed to fetch multi-location data");
        setLocationData({});
      } finally {
        setIsLoading(false);
      }
    }

    fetchMultiLocationData();
  }, [timeRange, locationIds.join(',')]); // Use join to properly track array changes

  return { locationData, isLoading, error };
} 