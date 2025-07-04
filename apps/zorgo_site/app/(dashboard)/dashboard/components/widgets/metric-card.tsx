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

interface MetricCardProps {
  config: {
    title?: string;
    value?: string | number;
    change?: number;
    icon?: string;
    theme?: string;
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
    value = "$12,345",
    change = 12.5,
    icon = "TrendingUp",
    theme = "primary",
  } = config;

  const isPositive = change >= 0;

  return (
    <div className="flex flex-col h-full">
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
          {Math.abs(change)}%
        </div>
      </div>
      <div className="flex-1 flex flex-col justify-center">
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        <p className="text-2xl font-bold mt-1">{value}</p>
      </div>
    </div>
  );
}
