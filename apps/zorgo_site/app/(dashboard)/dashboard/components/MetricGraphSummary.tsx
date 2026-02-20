import { cn } from "@/lib/utils";
import { MetricUIData, MetricStatsProperty, CardConfig } from "@zorgo/universal/interfaces";
import { useGetMetricData } from "./MetricHooks";

type GraphCardConfig = Extract<CardConfig, { type: "graph" }>;

interface MetricGraphSummaryProps {
  card: GraphCardConfig;
  selected: boolean;
  onClick: () => void;
}

export default function MetricGraphSummary({
  card,
  selected,
  onClick,
}: MetricGraphSummaryProps) {
  const data = useGetMetricData(card.metricId) as MetricUIData;
  const { dataPoints, metricConfig, stats } = data;

  if (!metricConfig || !dataPoints?.length || !stats?.length) {
    return (
      <div
        className="rounded-xl bg-gray-100 hover:cursor-pointer"
        onClick={onClick}
      >
        <div className="flex h-full flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
          <span className="text-sm text-gray-400">No Data</span>
        </div>
      </div>
    );
  }

  const stat = stats[card.propertyIndex];
  const primaryValue = stat ? stat[card.stat] : "";

  return (
    <div
      className={cn(
        "rounded-xl border bg-card text-card-foreground shadow-lg hover:shadow-2xl transition-shadow hover:cursor-pointer",
        selected && "text-white bg-[#6636bf] shadow-2xl"
      )}
      onClick={onClick}
    >
      <div className="flex h-full flex-col tracking-normal justify-between px-4 py-4 sm:px-6 sm:py-6">
        <div>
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
            {card.title}
          </div>
        </div>
      </div>
    </div>
  );
}
