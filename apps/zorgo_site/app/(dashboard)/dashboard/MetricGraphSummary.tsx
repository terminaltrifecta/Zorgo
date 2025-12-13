import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowUpIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { DataPoint } from "@zorgo/universal/interfaces";
import { MetricUIData, MetricStatsProperty } from "@zorgo/universal/interfaces";

interface MetricGraphSummaryProps {
  title: string;
  data: MetricUIData;
  propertyIndex: number; // which property of the metric you want info for
  selected: boolean; // whether the card is selected
  onClick: () => void;
  selectedStatProperty: MetricStatsProperty; // which stat of the property you want to display
}

export default function MetricGraphSummary({
  title,
  data,
  selected,
  propertyIndex,
  selectedStatProperty,
  onClick,
}: MetricGraphSummaryProps) {
  const { dataPoints, metricConfig, stats } = data;

  if (!metricConfig || !dataPoints?.length || !stats?.length) {
    return (
      <div className="flex h-96 items-center justify-center text-muted-foreground">
        No Data
      </div>
    );
  }

  // pick the requested stats object and then the specific field (sum, mean, etc.)
  const stat = stats[propertyIndex];
  const primaryValue = stat ? stat[selectedStatProperty] : "";

  return (
    <div
      className={cn(
        "rounded-xl border bg-card text-card-foreground shadow-lg hover:shadow-2xl transition-shadow hover:cursor-pointer",
        selected && "text-white bg-[#6636bf] shadow-2xl"
      )}
      onClick={onClick}
    >
      <div className="flex h-full flex-col tracking-normal justify-between px-4 py-4 sm:px-6 sm:py-6">
        {/*content at top of card */}
        <div>
          {/*main value*/}
          <div
            className={cn(
              "font-semibold tracking-tight text-2xl leading-none",
              selected && "text-white"
            )}
          >
            {primaryValue}
          </div>
          <div
            className={cn(
              "text-muted-foreground pl-4",
              selected && "text-white"
            )}
          >
            {title}
          </div>
        </div>
      </div>
    </div>
  );
}
