import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import { useDashboardStore, chartConfig } from "@/stores";

export function RevenueChart() {
  // Get data directly from store
  const data = useDashboardStore(state => state.performanceData);
  const timeRange = useDashboardStore(state => state.timeRange);
  const isLoading = useDashboardStore(state => state.isLoadingPerformance);
  const hasData = data.length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Revenue Over Time</CardTitle>
        <CardDescription>
          {isLoading 
            ? "Loading revenue data..." 
            : hasData 
              ? `Real-time revenue data from your franchise locations (${timeRange})`
              : `Total revenue over the ${timeRange} (sample data)`
          }
        </CardDescription>
      </CardHeader>
      <CardContent className="h-[300px] pt-4">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-muted-foreground">Loading chart data...</div>
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-full w-full">
            <AreaChart data={data} accessibilityLayer>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis 
                dataKey="date" 
                angle={-45}
                textAnchor="end"
                height={60}
              />
              <YAxis />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Area
                type="monotone"
                dataKey="revenue"
                fill="var(--chart-2)"
                stroke="var(--chart-2)"
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
} 