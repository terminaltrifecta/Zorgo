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
import useDashboardStore from "@/stores/dashboard-store";
import { chartConfig } from "@/components/dashboard/config";


export function SalesQuantityChart({ mounted }: { mounted: boolean }) {
  // Get data directly from store
  const data = useDashboardStore(state => state.performanceData);
  const timeRange = useDashboardStore(state => state.timeRange);
  const loading = useDashboardStore(state => state.loading);
  const hasData = data.length > 0;

  if (!mounted) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Sales Quantity Over Time</CardTitle>
          <CardDescription>
            Loading chart data...
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[400px] pt-4">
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
        <CardTitle>Sales Quantity Over Time</CardTitle>
        <CardDescription>
          {loading 
            ? "Loading order data..." 
            : hasData 
              ? `Real-time order count data from your franchise locations (${timeRange})`
              : `Number of items sold over the ${timeRange} (sample data)`
          }
        </CardDescription>
      </CardHeader>
      <CardContent className="h-[400px] pt-4">
        {loading ? (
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