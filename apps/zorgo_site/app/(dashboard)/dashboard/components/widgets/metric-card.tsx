"use client";

import {
  ArrowUp,
  ArrowDown,
  TrendingUp,
  DollarSign,
  Users,
  Package,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { getOrdersCount, getRevenueSum } from "@/utils/async-utils";
import useDashboardStore from "@/stores/dashboard-store";
import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
dayjs.extend(isoWeek);

interface MetricCardProps {
  config: {
    title?: string;
    value?: string | number;
    change?: number;
    icon?: string;
    theme?: string;
    timeRange?: string;
  };
}

const ICON_MAP: Record<string, React.ReactNode> = {
  TrendingUp: <TrendingUp className="h-5 w-5" />,
  DollarSign: <DollarSign className="h-5 w-5" />,
  Users: <Users className="h-5 w-5" />,
  Package: <Package className="h-5 w-5" />,
};

export function MetricCard({ config }: MetricCardProps) {
  const {
    title = "Total Revenue",
    value = 0,
    change = 0,
    icon = "TrendingUp",
    theme = "primary",
    timeRange = "daily",
  } = config;

  const { selectedLocationId, userLocations } = useDashboardStore();

  const [currentValue, setCurrentValue] = useState<number | string>(value);
  const [percentChange, setPercentChange] = useState<number>(change);
  const [previousValue, setPreviousValue] = useState<number>(0);

  useEffect(() => {
    if (title !== "Total Orders" && title !== "Total Revenue") return;

    const locationIds =
      selectedLocationId === "all"
        ? userLocations.map((l) => l.location_id)
        : [selectedLocationId];

    if (locationIds.length === 0) return;

    const now = dayjs();
    let start: dayjs.Dayjs, prevStart: dayjs.Dayjs;

    switch (timeRange) {
      case "weekly":
        start = now.startOf("week");
        prevStart = start.subtract(1, "week");
        break;
      case "monthly":
        start = now.startOf("month");
        prevStart = start.subtract(1, "month");
        break;
      case "yearly":
        start = now.startOf("year");
        prevStart = start.subtract(1, "year");
        break;
      default:
        start = now.startOf("day");
        prevStart = start.subtract(1, "day");
    }

    const end = now.toISOString();
    const startISO = start.toISOString();
    const prevEnd = start.subtract(1, "second").toISOString();
    const prevStartISO = prevStart.toISOString();

    (async () => {
      let current = 0;
      let previous = 0;

      if (title === "Total Orders") {
        current = await getOrdersCount(locationIds as number[], startISO, end);
        previous = await getOrdersCount(locationIds as number[], prevStartISO, prevEnd);
      } else if (title === "Total Revenue") {
        current = await getRevenueSum(locationIds as number[], startISO, end);
        previous = await getRevenueSum(locationIds as number[], prevStartISO, prevEnd);
      }

      setPreviousValue(previous);
      if (title === "Total Revenue") {
        setCurrentValue(`$${(current / 100).toLocaleString()}`);
        setPreviousValue(previous / 100);
      } else {
        setCurrentValue(current);
      }
      if (previous === 0) {
        setPercentChange(0);
      } else {
        setPercentChange(((current - previous) / previous) * 100);
      }
    })();
  }, [title, selectedLocationId, userLocations, timeRange]);

  const isPositive = percentChange >= 0;

  return (
    <div className="flex flex-col h-full py-2">
      <div className="flex items-center justify-between mb-2">
        <div
          className={cn(
            "p-2 rounded-lg",
            theme === "primary" && "bg-purple-100 text-purple-600",
            theme === "success" && "bg-green-100 text-green-600",
            theme === "warning" && "bg-yellow-100 text-yellow-600",
            theme === "danger" && "bg-red-100 text-red-600"
          )}
        >
          {ICON_MAP[icon] || ICON_MAP.TrendingUp}
        </div>
        <div
          className={cn(
            "flex items-center gap-1 text-sm font-medium",
            isPositive ? "text-green-600" : "text-red-600"
          )}
        >
          {isPositive ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          )}
          {Math.abs(percentChange).toFixed(1)}%
        </div>
      </div>
      <div className="flex-1 flex flex-col justify-center">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
          <span className="text-xs text-muted-foreground">
            {timeRange.charAt(0).toUpperCase() + timeRange.slice(1)}
          </span>
        </div>
        <p className="text-2xl font-bold mt-1">{currentValue}</p>
      </div>
    </div>
  );
}
