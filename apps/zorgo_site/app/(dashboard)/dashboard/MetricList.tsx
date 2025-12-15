import { ChevronDown, ChevronUp } from "lucide-react";
import { useState, useMemo, useCallback } from "react";
import { DataPoint } from "@zorgo/universal/interfaces";
import {
  useGetAvailableMetrics,
  useSetPropertyBeingSorted,
  useSetSortOrder,
} from "@/stores/MetricStore";
import { MetricUIData } from "@zorgo/universal/interfaces";

interface MetricListProps {
  data: MetricUIData;
}

export default function MetricList({ data }: MetricListProps) {
  const { dataPoints, metricConfig, stats } = data;
  // handles header click
  const setPropertyBeingSorted = useSetPropertyBeingSorted();
  const setSortOrder = useSetSortOrder();

  if (!metricConfig || !metricConfig.properties?.length) {
    return (
      <div className="flex h-96 items-center justify-center text-muted-foreground">
        No Data
      </div>
    );
  }

  const handleHeaderClick = (i: number) => {
    // do not allow sorting on non-sortable properties
    const prop = metricConfig?.properties?.[i];
    if (!prop?.sortable) {
      return;
    }

    if (metricConfig?.propertyBeingSorted === i) {
      // toggle sort
      const next = !metricConfig.sortOrder;
      setSortOrder(metricConfig.metricId, next);
    } else {
      setPropertyBeingSorted(metricConfig.metricId, i);
      setSortOrder(metricConfig.metricId, true);
    }
  };

  return (
    <div className="flex flex-col h-96">
      <div className="bg-gray-200 h-[10%]-300 text-muted-foreground">
        {/*header row */}
        <div
          className="grid h-full"
          style={{
            gridTemplateColumns: `repeat(${metricConfig.properties.length}, 1fr)`,
          }}
        >
          {metricConfig.properties.map((property, i) => {
            const isSortable = property.sortable;

            return (
              <div key={i} className="bg-white flex flex-row px-2 py-2">
                <div
                  className={`w-3/4 justify-center ${
                    isSortable ? "cursor-pointer" : "cursor-default"
                  }`}
                  onClick={isSortable ? () => handleHeaderClick(i) : undefined}
                >
                  {property.dataName}
                </div>
                <div className="w-1/4 justify-center">
                  {isSortable && metricConfig.propertyBeingSorted === i && (
                    <div
                      className="flex items-center justify-center w-full h-full cursor-pointer"
                      onClick={() => handleHeaderClick(i)}
                    >
                      {metricConfig.sortOrder ? (
                        <ChevronUp className="color-blue-500" />
                      ) : (
                        <ChevronDown />
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="h-[90%] overflow-y-auto">
        {/*data rows */}
        {dataPoints?.map((row, rowIndex) => (
          <div
            key={rowIndex}
            className="grid pl-2 py-1.5"
            style={{
              gridTemplateColumns: `repeat(${metricConfig.properties.length}, 1fr)`,
            }}
          >
            {metricConfig.properties.map((property, colIndex) => {
              const value = row.properties[colIndex];

              return (
                <div
                  key={colIndex}
                  className={rowIndex % 2 === 0 ? "bg-white" : "bg-gray-100"}
                >
                  {value}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
