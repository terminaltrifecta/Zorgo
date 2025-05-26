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
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import { useDashboardStore, chartConfig } from "@/stores";

export function SalesQuantityChart() {
  // Get data directly from store
  const data = useDashboardStore(state => state.performanceData);
  const timeRange = useDashboardStore(state => state.timeRange);
  const isLoading = useDashboardStore(state => state.isLoadingPerformance);
  const hasData = data.length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sales Quantity Over Time</CardTitle>
        <CardDescription>
          {isLoading 
            ? "Loading order data..." 
            : hasData 
              ? `Real-time order count data from your franchise locations (${timeRange})`
              : `Number of items sold over the ${timeRange} (sample data)`
          }
        </CardDescription>
      </CardHeader>
      <CardContent className="h-[400px] pt-4">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-muted-foreground">Loading chart data...</div>
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-full w-full">
            <LineChart data={data} accessibilityLayer>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis 
                dataKey="date" 
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line
                type="monotone"
                dataKey="quantity"
                stroke="var(--chart-1)"
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
} 