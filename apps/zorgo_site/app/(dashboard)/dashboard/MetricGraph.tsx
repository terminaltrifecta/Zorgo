import { useCallback, useState, useMemo } from "react";
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceArea,
  ResponsiveContainer,
} from "recharts";
import type { DataPoint } from "@zorgo/universal/interfaces";
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
} from "date-fns";
import { MetricUIData } from "@zorgo/universal/interfaces";


const getYMax = (value: number): number => {
  if (value <= 0) return 10;

  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;

  let niceMultiplier: number;
  if (normalized <= 1) niceMultiplier = 1;
  else if (normalized <= 2) niceMultiplier = 2;
  else if (normalized <= 5) niceMultiplier = 5;
  else niceMultiplier = 10;

  return (
    Math.ceil(value / (magnitude * niceMultiplier)) *
    (magnitude * niceMultiplier)
  );
};

const Chart = ({
  data,
  dataKey = "value",
  stroke = "#8884d8",
  yAxisLabel = "Value",
}: {
  data: MetricUIData;
  dataKey?: string;
  stroke?: string;
  yAxisLabel?: string;
}) => {
  const { dataPoints, metricConfig } = data;
  if (!metricConfig || !dataPoints?.length) {
    return (
      <div className="flex items-center justify-center h-[400px] text-muted-foreground">
        No data
      </div>
    );
  }

  const propsMeta = metricConfig.properties ?? [];

  const pickYIndex = () => {
    const sortedIdx = metricConfig.propertyBeingSorted ?? 0;
    const sortedType = propsMeta[sortedIdx]?.dataType;
    if (["number", "currency"].includes(sortedType ?? "")) return sortedIdx;
    const idx = propsMeta.findIndex((p) =>
      ["number", "currency"].includes(p.dataType ?? "")
    );
    return idx === -1 ? 0 : idx;
  };

  const pickXIndex = () => {
    const dtIdx = propsMeta.findIndex(
      (p) => p.dataType === "date" || p.dataType === "time"
    );
    if (dtIdx !== -1) return dtIdx;
    const catIdx = propsMeta.findIndex(
      (p) => !["number", "currency"].includes(p.dataType)
    );
    return catIdx === -1 ? 0 : catIdx;
  };

  const yIndex = pickYIndex();
  const xIndex = pickXIndex();

  const xType = propsMeta[xIndex]?.dataType ?? "string";
  const yType = propsMeta[yIndex]?.dataType ?? "number";

  const isXNumeric = ["number", "currency", "date", "time"].includes(xType);

  // Use MetricHooks' formatting for display, but drive the chart from raw values:
  // - X: numeric (epoch for date/time), sorted ascending so timeseries render correctly
  // - Y: numeric (raw or cents→dollars), while tooltips use formatted display values
  const chartData = dataPoints.map((dp: any) => {
    const rawX =
      (dp as any).rawProperties?.[xIndex] ?? (dp as any).properties?.[xIndex];
    const rawY =
      (dp as any).rawProperties?.[yIndex] ?? (dp as any).properties?.[yIndex];

    const x = isXNumeric ? Number(rawX) : rawX;
    let yNum = Number(rawY);
    if (yType === "currency") yNum = yNum / 100; // cents → dollars

    return {
      x,
      y: yNum,
      rawY,
      rawX,
      displayX: (dp as any).properties?.[xIndex],
      displayY: (dp as any).properties?.[yIndex],
    };
  });

  const [minX, maxX] = isXNumeric
    ? [
      Math.min(...chartData.map((p) => Number(p.x) || 0)),
      Math.max(...chartData.map((p) => Number(p.x) || 0)),
    ]
    : [0, 0];

  const sortedChartData = isXNumeric
    ? [...chartData].sort((a, b) => (Number(a.x) || 0) - (Number(b.x) || 0))
    : chartData;

  // Transform the series into a cumulative (running total) line so
  // the value never drops within the selected time period.
  const cumulativeChartData = useMemo(() => {
    if (!sortedChartData.length) return [];

    let runningTotal = 0;
    return sortedChartData.map((point) => {
      const increment = Number(point.y) || 0;
      runningTotal += increment;

      const cumulativeY = runningTotal;

      return {
        ...point,
        y: cumulativeY,
        // Keep tooltip display aligned with the cumulative value
        displayY:
          yType === "currency"
            ? `$${cumulativeY.toFixed(2)}`
            : String(cumulativeY),
      };
    });
  }, [sortedChartData, yType]);

  const niceYMax = useMemo(() => {
    if (!cumulativeChartData.length) return 100;
    const maxValue = Math.max(...cumulativeChartData.map((d) => d.y || 0));
    return getYMax(maxValue);
  }, [cumulativeChartData]);

  if (!dataPoints || dataPoints.length === 0) {
    return (
      <div className="flex items-center justify-center h-[400px] text-muted-foreground">
        No data available
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={400}>
      <LineChart data={cumulativeChartData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis
          dataKey="x"
          tickMargin={8}
          type={isXNumeric ? "number" : "category"}
          domain={isXNumeric ? [minX, maxX] : undefined}
          tickFormatter={(value) => {
            if (xType === "date" || xType === "time") {
              const d = new Date(Number(value));
              if (Number.isNaN(d.getTime())) return String(value ?? "");
              return xType === "date"
                ? d.toLocaleDateString()
                : d.toLocaleTimeString();
            }
            return String(value ?? "");
          }}
        />
        <YAxis
          dataKey="y"
          type="number"
          domain={[0, niceYMax]}
          width={80} // give the Y axis more horizontal space
          tickMargin={8} // extra space between ticks and chart area
          tickFormatter={(value) => {
            if (yType === "currency") {
              const num = Number(value);
              if (Number.isNaN(num)) return String(value ?? "");
              return `$${num.toFixed(2)}`;
            }
            return String(value ?? "");
          }}
          label={{
            value: yAxisLabel,
            angle: -90,
            position: "insideLeft",
            offset: 0, // move the label further left from the chart
          }}
        />
        <Tooltip
          formatter={(_, __, { payload }: any) => {
            const displayY = payload?.displayY;
            // [value, name] — use the same label as the Y axis
            return [displayY, yAxisLabel];
          }}
          labelFormatter={(_, payload: any[]) =>
            payload?.[0]?.payload?.displayX
          }
        />
        <Line
          type="monotone"
          dataKey="y"
          stroke={stroke}
          strokeWidth={2}
          dot={{ r: 3 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
};

export default Chart;
