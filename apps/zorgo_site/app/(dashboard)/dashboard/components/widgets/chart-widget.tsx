"use client";

import { useMemo, useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

import dayjs from "dayjs";
import { getRevenueSeries, getRevenueSum } from "@/utils/async-utils";
import useDashboardStore from "@/stores/dashboard-store";

interface ChartWidgetProps {
  config: {
    title?: string;
    chartType?: "bar" | "line" | "pie";
    showLegend?: boolean;
    data?: any[];
    timeFrame?: "weekly" | "monthly" | "yearly";
    timeRange?: "daily" | "weekly" | "monthly" | "yearly";
  };
}

const DEFAULT_DATA = [
  { name: "Mon", value: 4000, value2: 2400 },
  { name: "Tue", value: 3000, value2: 1398 },
  { name: "Wed", value: 2000, value2: 9800 },
  { name: "Thu", value: 2780, value2: 3908 },
  { name: "Fri", value: 1890, value2: 4800 },
  { name: "Sat", value: 2390, value2: 3800 },
  { name: "Sun", value: 3490, value2: 4300 },
];

// Default placeholder data when revenue breakdown hasn't loaded yet
const PIE_DATA = [
  { name: "Profit", value: 0, color: "#6D28D9" },
  { name: "Labor Costs", value: 0, color: "#8B5CF6" },
  { name: "Cost of Goods", value: 0, color: "#C084FC" },
];

const PIE_COLORS = ["#6D28D9", "#8B5CF6", "#C084FC"];

export function ChartWidget({ config }: ChartWidgetProps) {
  const {
    title = "Chart",
    chartType = "bar",
    showLegend = true,
    data: providedData,
    timeRange = "weekly",
  } = config;

  const { selectedLocationId, userLocations } = useDashboardStore();
  const [series, setSeries] = useState<any[]>([]);
  const [pieData, setPieData] = useState<any[]>([]);

  useEffect(() => {
    if (!(chartType === "bar" && title.toLowerCase().includes("revenue"))) return;

    const locationIds =
      selectedLocationId === "all"
        ? userLocations.map((l) => l.location_id)
        : [selectedLocationId];

    if (locationIds.length === 0) return;

    (async () => {
      const dataSeries = await getRevenueSeries(locationIds as number[], timeRange as "weekly" | "monthly" | "yearly");
      // convert cents to dollars for display
      setSeries(
        dataSeries.map((d) => ({ ...d, value: d.value / 100, value2: d.value2 / 100 }))
      );
    })();
  }, [title, chartType, timeRange, selectedLocationId, userLocations]);

  // Pie chart revenue breakdown
  useEffect(() => {
    if (!(chartType === "pie" && title.toLowerCase().includes("revenue"))) return;

    const locationIds =
      selectedLocationId === "all"
        ? userLocations.map((l) => l.location_id)
        : [selectedLocationId];

    if (locationIds.length === 0) return;

    const now = dayjs();
    let start;
    switch (timeRange) {
      case "weekly":
        start = now.startOf("week");
        break;
      case "monthly":
        start = now.startOf("month");
        break;
      case "yearly":
        start = now.startOf("year");
        break;
      default:
        start = now.startOf("day");
    }
    const startISO = start.toISOString();
    const endISO = now.toISOString();

    (async () => {
      const revenueCents = await getRevenueSum(locationIds as number[], startISO, endISO);
      const revenue = revenueCents / 100;
      const profit = revenue * 0.3;
      const labor = revenue * 0.3;
      const cogs = revenue * 0.4;
      setPieData([
        { name: "Profit", value: profit, color: PIE_COLORS[0] },
        { name: "Labor Costs", value: labor, color: PIE_COLORS[1] },
        { name: "Cost of Goods", value: cogs, color: PIE_COLORS[2] },
      ]);
    })();
  }, [chartType, title, timeRange, selectedLocationId, userLocations]);

  // Generate placeholder bar data if none provided and chartType is bar
  const generateBarData = () => {
    if (chartType !== "bar") return DEFAULT_DATA;

    if (timeRange === "weekly") {
      const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      return days.map((d) => ({ name: d, value: 0 }));
    }

    if (timeRange === "monthly") {
      const months = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      return months.map((m) => ({ name: m, value: 0 }));
    }

    // yearly – last 5 years up to current
    const currentYear = dayjs().year();
    return Array.from({ length: 5 }).map((_, i) => {
      const year = currentYear - 4 + i;
      return { name: String(year), value: 0 };
    });
  };

  let data;
  if (providedData && providedData.length) {
    data = providedData;
  } else if (chartType === "bar") {
    data = series.length ? series : generateBarData();
  } else if (chartType === "pie") {
    data = pieData.length ? pieData : PIE_DATA;
  } else {
    data = DEFAULT_DATA;
  }

  const chartContent = useMemo(() => {
    switch (chartType) {
      case "line":
        return (
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" stroke="#888" fontSize={12} />
            <YAxis stroke="#888" fontSize={12} />
            <Tooltip
              contentStyle={{
                backgroundColor: "rgba(255, 255, 255, 0.95)",
                border: "1px solid #e0e0e0",
                borderRadius: "8px",
              }}
            />
            {showLegend && <Legend />}
            <Line
              type="monotone"
              dataKey="value"
              stroke="#7C3AED"
              strokeWidth={2}
              dot={{ fill: "#7C3AED", r: 4 }}
              name="Revenue"
            />
            <Line
              type="monotone"
              dataKey="value2"
              stroke="#A855F7"
              strokeWidth={2}
              dot={{ fill: "#A855F7", r: 4 }}
              name="Profit"
            />
          </LineChart>
        );

      case "pie":
        return (
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              outerRadius="75%"
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color || PIE_COLORS[index % PIE_COLORS.length]} />
              ))}
            </Pie>
            {showLegend && (
              <Legend
                layout="vertical"
                align="left"
                verticalAlign="middle"
                iconType="circle"
                wrapperStyle={{ left: 0, marginLeft: 64 }}
              />
            )}
            <Tooltip
              formatter={(value: any, name: string) => [`$${Number(value).toFixed(2)}`, name]}
              separator=": "
              contentStyle={{
                backgroundColor: "rgba(255, 255, 255, 0.95)",
                border: "1px solid #e0e0e0",
                borderRadius: "8px",
              }}
            />
          </PieChart>
        );

      default: // bar
        return (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" stroke="#888" fontSize={12} />
            <YAxis stroke="#888" fontSize={12} />
            <Tooltip
              labelFormatter={(label: string) => {
                if (timeRange === "weekly") {
                  const map: Record<string,string> = {Sun:"Sunday",Mon:"Monday",Tue:"Tuesday",Wed:"Wednesday",Thu:"Thursday",Fri:"Friday",Sat:"Saturday"};
                  return map[label] || label;
                }
                if (timeRange === "monthly") {
                  const map: Record<string,string> = {Jan:"January",Feb:"February",Mar:"March",Apr:"April",May:"May",Jun:"June",Jul:"July",Aug:"August",Sep:"September",Oct:"October",Nov:"November",Dec:"December"};
                  return map[label] || label;
                }
                return label;
              }}
              cursor={{ fill: "rgba(124,58,237,0.05)" }}
              formatter={(value: any) => `$${value}`}
              contentStyle={{
                backgroundColor: "rgba(255, 255, 255, 0.95)",
                border: "1px solid #e0e0e0",
                borderRadius: "8px",
              }}
            />
            {showLegend && <Legend />}
            <Bar
              dataKey="value"
              fill="#7C3AED"
              radius={[8, 8, 0, 0]}
              name="Revenue"
            />
            <Bar
              dataKey="value2"
              fill="#A855F7"
              radius={[8, 8, 0, 0]}
              name="Profit"
            />
          </BarChart>
        );
    }
  }, [chartType, data, showLegend, timeRange]);

  return (
    <div className="flex flex-col h-full py-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        {chartType === "bar" && (
          <span className="text-xs text-muted-foreground capitalize">
            {timeRange}
          </span>
        )}
        {chartType === "pie" && (
          <span className="text-xs text-muted-foreground capitalize">
            {timeRange}
          </span>
        )}
      </div>
      <div className="flex-1">
        <ResponsiveContainer width="100%" height="100%">
          {chartContent}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
