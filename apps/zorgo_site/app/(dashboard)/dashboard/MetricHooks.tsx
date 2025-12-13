import { useMemo } from "react";
import {
  useGetDataPoints,
  useGetActiveRequests,
  useGetAvailableMetrics,
  useGetRawStatsByRequest,
} from "@/stores/MetricStore";
import { useGetSelectedLocation } from "@zorgo/universal/store/LocationStore";
import {
  DataPoint,
  Metric,
  MetricUIDataPoint,
  MetricUIData,
  MetricStats,
} from "@zorgo/universal/interfaces";

// memoized fiiltered data for each metric
// in order of metric ids in supabase
// with <3 from casey

// format

// return a bunch of useful ui data based off a specific dataset
export function useGetMetricData(metricId: number): MetricUIData {
  const dataPoints = useGetDataPoints();
  const activeRequests = useGetActiveRequests();
  const selectedLocation = useGetSelectedLocation();
  const rawStatsByRequest = useGetRawStatsByRequest();
  const selectedMetricConfig = useGetAvailableMetrics().find(
    (metric) => metric.metricId === metricId
  );
  const mostRecentRequestIndex = activeRequests[metricId];

  return useMemo(() => {
    // prevent null / undefined
    if (
      mostRecentRequestIndex === -1 ||
      mostRecentRequestIndex === undefined ||
      !selectedMetricConfig ||
      !selectedMetricConfig.properties?.length ||
      selectedMetricConfig.propertyBeingSorted === null ||
      selectedMetricConfig.primaryPropertyIndex === null ||
      selectedMetricConfig.primaryPropertyIndex === undefined
    ) {
      console.log(
        "[METRICHOOKS] problem fetching metric data in MetricHooks.tsx for metric",
        metricId
      );
      return {
        dataPoints: [],
        metricConfig: null,
        stats: [],
      };
    }

    // filter out irrelevant data points
    const selectedMetricDataPoints =
      selectedLocation?.location_id === 0
        ? dataPoints
          .filter((dp) => dp.metricId === metricId)
          .filter((dp) => dp.metricRequestIndex === mostRecentRequestIndex)
          .filter((dp) => (dp.locationId?.length ?? 0) === 0) // franchise-wide
        : dataPoints
          .filter((dp) => dp.metricId === metricId)
          .filter((dp) => dp.metricRequestIndex === mostRecentRequestIndex)
          .filter((dp) =>
            dp.locationId?.includes(selectedLocation?.location_id!)
          );

    // format currency values with dollar signs etc
    const prettyDataPoints = _formatDataPoints(
      selectedMetricDataPoints,
      selectedMetricConfig
    );

    // sort according to user preference
    const sortedDataPoints = _sortDataPointsByProperty(
      prettyDataPoints,
      selectedMetricConfig
    );

    const rawStatsForRequest = rawStatsByRequest[mostRecentRequestIndex] ?? [];

    // get stats
    const stats: MetricStats[] = rawStatsForRequest.map((s, propertyIndex) => {
      const dataType =
        selectedMetricConfig.properties[propertyIndex]?.dataType ?? "";

      return {
        min: _formatData(s.min, dataType),
        max: _formatData(s.max, dataType),
        mean: _formatData(s.mean, dataType),
        stdDev: s.stdDev,
        median: _formatData(s.median, dataType),
        sum: _formatData(s.sum, dataType),
        count: s.count,
      };
    });

    return {
      dataPoints: sortedDataPoints,
      metricConfig: selectedMetricConfig,
      stats,
    };
  }, [
    dataPoints,
    mostRecentRequestIndex,
    selectedLocation?.location_id,
    selectedMetricConfig?.metricId,
    selectedMetricConfig?.propertyBeingSorted,
    selectedMetricConfig?.sortOrder,
    metricId,
    rawStatsByRequest,
  ]);
}

function _sortDataPointsByProperty(
  dataPoints: MetricUIDataPoint[],
  selectedMetricConfig: Metric
): MetricUIDataPoint[] {
  return [...dataPoints].sort((a, b) => {
    const idx = selectedMetricConfig.propertyBeingSorted ?? 0;

    // use raw (unformatted) values for sorting to avoid issues like
    // "$92" vs "$300" being compared as strings
    const aRaw = (a.rawProperties ?? a.properties)[idx];
    const bRaw = (b.rawProperties ?? b.properties)[idx];

    const aNum = typeof aRaw === "number" ? aRaw : Number(aRaw);
    const bNum = typeof bRaw === "number" ? bRaw : Number(bRaw);
    const aIsNum = !isNaN(aNum);
    const bIsNum = !isNaN(bNum);

    let comparison = 0;
    if (aIsNum && bIsNum) {
      comparison = aNum - bNum;
    } else {
      // fall back to string comparison using the (possibly formatted) display values
      const aDisplay = a.properties[idx];
      const bDisplay = b.properties[idx];
      comparison = String(aDisplay ?? "").localeCompare(String(bDisplay ?? ""));
    }

    return (selectedMetricConfig.sortOrder ?? true) ? comparison : -comparison;
  });
}

function _formatDataPoints(
  selectedMetricDataPoints: DataPoint[],
  selectedMetricConfig: Metric
): MetricUIDataPoint[] {
  return selectedMetricDataPoints.map((dp) => ({
    ...dp,
    rawProperties: dp.properties,
    properties: dp.properties.map((p, idx) =>
      _formatData(p, selectedMetricConfig.properties[idx]?.dataType ?? "")
    ),
  }));
}

// need to restrict to properties of numeric type

// should return in same formatting as property


// format data
function _formatData(value: any, rendering: string) {
  if (value === null || value === undefined) return "";

  switch (rendering) {
    case "currency": {
      const num = Number(value);
      if (Number.isNaN(num)) return String(value ?? "");
      return `$${(num / 100).toFixed(2)}`;
    }
    case "number": {
      const num = Number(value);
      if (Number.isNaN(num)) return String(value ?? "");
      // one decimal place
      return num.toFixed(1);
    }
    case "integer": {
      const num = Number(value);
      if (Number.isNaN(num)) return String(value ?? "");
      return num.toFixed(0);
    }
    case "date": {
      const d = new Date(value);
      return Number.isNaN(d.getTime())
        ? String(value ?? "")
        : d.toLocaleDateString();
    }
    case "time": {
      const d = new Date(value);
      return Number.isNaN(d.getTime())
        ? String(value ?? "")
        : d.toLocaleTimeString();
    }
    case "string":
    case "text":
    default:
      return String(value ?? "");
  }
}

// interface as exported by this hook
