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
import useDashboardStore from "@/stores/dashboard-store";
import { chartConfig } from "@/components/dashboard/config";


export function RevenueChart({ mounted }: { mounted: boolean }) {
  // Get data directly from store
  const data = useDashboardStore(state => state.performanceData);
  const timeRange = useDashboardStore(state => state.timeRange);
  const loading = useDashboardStore(state => state.loading);
  const hasData = data.length > 0;

  if (!mounted) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Revenue Over Time</CardTitle>
          <CardDescription>
            Loading revenue data...
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[300px] pt-4">
          <div className="flex items-center justify-center h-full">
            <div className="text-muted-foreground">Loading chart data...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Revenue Over Time</CardTitle>
        <CardDescription>
          {loading 
            ? "Loading revenue data..." 
            : hasData 
              ? `Real-time revenue data from your franchise locations (${timeRange})`
              : `Total revenue over the ${timeRange} (sample data)`
          }
        </CardDescription>
      </CardHeader>
      <CardContent className="h-[300px] pt-4">
        {loading ? (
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