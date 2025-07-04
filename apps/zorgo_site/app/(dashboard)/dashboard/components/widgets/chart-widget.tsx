"use client";

import { useMemo } from "react";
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

interface ChartWidgetProps {
  config: {
    title?: string;
    chartType?: "bar" | "line" | "pie";
    showLegend?: boolean;
    data?: any[];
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

const PIE_DATA = [
  { name: "Desktop", value: 400, color: "#7C3AED" },
  { name: "Mobile", value: 300, color: "#A855F7" },
  { name: "Tablet", value: 200, color: "#C084FC" },
  { name: "Other", value: 100, color: "#E9D5FF" },
];

export function ChartWidget({ config }: ChartWidgetProps) {
  const {
    title = "Weekly Revenue",
    chartType = "bar",
    showLegend = true,
    data = chartType === "pie" ? PIE_DATA : DEFAULT_DATA,
  } = config;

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
              label={({ name, percent }) =>
                `${name} ${(percent * 100).toFixed(0)}%`
              }
              outerRadius="80%"
              fill="#8884d8"
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color || "#7C3AED"} />
              ))}
            </Pie>
            <Tooltip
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
  }, [chartType, data, showLegend]);

  return (
    <div className="flex flex-col h-full">
      <h3 className="text-lg font-semibold mb-4">{title}</h3>
      <div className="flex-1">
        <ResponsiveContainer width="100%" height="100%">
          {chartContent}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
