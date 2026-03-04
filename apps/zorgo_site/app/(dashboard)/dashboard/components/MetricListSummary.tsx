import { cn } from "@/lib/utils";
import { MetricUIData, CardConfig } from "@zorgo/universal/interfaces";
import { useGetMetricData } from "./MetricHooks";

interface MetricListSummaryProps {
  card: CardConfig;
  selected: boolean;
  onClick: () => void;
}

export default function MetricListSummary({
  card,
  selected,
  onClick,
}: MetricListSummaryProps) {
  const data = useGetMetricData(card.metricId) as MetricUIData;
  const { dataPoints, metricConfig } = data;

  if (!metricConfig || !dataPoints?.length) {
    return (
      <div
        className="rounded-xl bg-gray-100 hover:cursor-pointer"
        onClick={onClick}
      >
        <div className="flex h-full flex-col items-center justify-center px-6 py-10">
          <span className="text-sm text-gray-400">No Data</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl border bg-card text-card-foreground shadow-lg hover:shadow-2xl transition-shadow hover:cursor-pointer",
        selected && "text-white bg-[#6636bf] shadow-2xl"
      )}
      onClick={onClick}
    >
      <div className="flex flex-row pr-2 pl-6 pt-6 pb-4">
        <div className="w-2/5">
          <div
            className={cn(
              "font-semibold tracking-tight text-2xl leading-none",
              selected && "text-white"
            )}
          >
            {metricConfig.metricName}
          </div>
          <div
            className={cn(
              "text-l text-muted-foreground tracking-normal",
              selected && "text-white"
            )}
          >
            {"sorted by " +
              metricConfig.properties?.[metricConfig.propertyBeingSorted]
                ?.dataName}
          </div>
        </div>
        <div className="flex flex-col w-3/5 pl-2">
          {dataPoints?.slice(0, 3).map((p) => (
            <div
              className="flex flex-col tracking-normal"
              key={p.properties[metricConfig.primaryPropertyIndex].toString()}
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className={cn("text-xl font-bold", selected && "text-white")}
                >
                  {p.properties[metricConfig.propertyBeingSorted]}
                </span>
                <span
                  className={cn(
                    "text-muted-foreground pl-4",
                    selected && "text-white"
                  )}
                >
                  {p.properties[metricConfig.primaryPropertyIndex]}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
