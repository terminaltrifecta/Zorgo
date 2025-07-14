import { useEffect, useState } from "react";
import { getPerformanceTimeseries } from "@/utils/async-utils";
import { 
  getDateRange, 
  getInterval, 
  transformTimeseriesData, 
  type ChartDataPoint, 
  type PerformanceTimeseriesDataPoint 
} from "@/utils/utils";

async function fetchPerformanceTimeseriesData(
  franchiseId: number,
  locationId: number | null,
  startDate: string,
  endDate: string,
  interval: string
): Promise<PerformanceTimeseriesDataPoint[] | null> {
    return getPerformanceTimeseries(franchiseId, startDate, endDate, interval, locationId);
}

export function usePerformanceData(timeRange: string, locationId?: number | null) {
  const [performanceData, setPerformanceData] = useState<ChartDataPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchPerformanceData() {
      const locationText = locationId ? `Location ${locationId}` : "All Locations";
      console.log(
        `DEBUG: Attempting to fetch performance summary for Franchise 1, ${locationText} (${timeRange})...`
      );

      const { startDate, endDate } = getDateRange(timeRange);
      const interval = getInterval(timeRange);
      const targetFranchiseId = 1;

      try {
        setIsLoading(true);
        const data = await fetchPerformanceTimeseriesData(
          targetFranchiseId,
          locationId || null,
          startDate,
          endDate,
          interval
        );

        if (data && data.length > 0) {
          console.log(
            `DEBUG: Successfully fetched performance summary for Franchise 1, ${locationText} (${timeRange}):`,
            data
          );
          const transformedData = transformTimeseriesData(data, timeRange);
          setPerformanceData(transformedData);
        } else if (data) {
          console.log(
            `DEBUG: Performance summary for Franchise 1, ${locationText} (${timeRange}) returned no data (empty array). Using fallback data.`
          );
          setPerformanceData([]);
        } else {
          console.warn(
            `DEBUG: Performance summary for Franchise 1, ${locationText} (${timeRange}) returned null data. Using fallback data.`
          );
          setPerformanceData([]);
        }
      } catch (e) {
        console.error(
          "DEBUG: Client-side error during the performance data fetch:",
          e
        );
        setPerformanceData([]);
      } finally {
        setIsLoading(false);
      }
    }

    fetchPerformanceData();
  }, [timeRange, locationId]);

  return { performanceData, isLoading };
} 