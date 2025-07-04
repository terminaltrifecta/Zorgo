"use client";

import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface ProgressBarProps {
  config: {
    title?: string;
    value?: number;
    maxValue?: number;
    showPercentage?: boolean;
    color?: string;
    subtitle?: string;
  };
}

export function ProgressBar({ config }: ProgressBarProps) {
  const {
    title = "Project Progress",
    value = 65,
    maxValue = 100,
    showPercentage = true,
    color = "purple",
    subtitle = "On track",
  } = config;

  const percentage = Math.round((value / maxValue) * 100);

  const getProgressColorClass = (color: string) => {
    switch (color) {
      case "purple":
        return "[&>div]:bg-purple-600";
      case "green":
        return "[&>div]:bg-green-600";
      case "blue":
        return "[&>div]:bg-blue-600";
      case "yellow":
        return "[&>div]:bg-yellow-600";
      case "red":
        return "[&>div]:bg-red-600";
      default:
        return "[&>div]:bg-purple-600";
    }
  };

  return (
    <div className="flex flex-col h-full justify-center">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium">{title}</h3>
          {showPercentage && (
            <span className="text-sm font-semibold text-purple-600">
              {percentage}%
            </span>
          )}
        </div>

        <div className="relative">
          <Progress
            value={percentage}
            className={cn("h-3", getProgressColorClass(color))}
          />
        </div>

        {subtitle && (
          <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
        )}

        <div className="flex justify-between text-xs text-muted-foreground">
          <span>
            {value} / {maxValue}
          </span>
          <span
            className={cn(
              "font-medium",
              percentage >= 75
                ? "text-green-600"
                : percentage >= 50
                  ? "text-yellow-600"
                  : "text-red-600"
            )}
          >
            {percentage >= 75
              ? "Excellent"
              : percentage >= 50
                ? "Good Progress"
                : "Needs Attention"}
          </span>
        </div>
      </div>
    </div>
  );
}
