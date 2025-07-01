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
  Legend,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import useDashboardStore from "@/stores/dashboard-store";
import { chartConfig } from "@/components/dashboard/config";

export function QuantityRevenueChart({ mounted }: { mounted: boolean }) {
  // Get data directly from store
  const data = useDashboardStore(state => state.performanceData);
  const timeRange = useDashboardStore(state => state.timeRange);
  const loading = useDashboardStore(state => state.loading);
  const hasData = data.length > 0;

  if (!mounted) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Quantity vs Revenue</CardTitle>
          <CardDescription>
            Loading comparison data...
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
        <CardTitle>Quantity vs Revenue</CardTitle>
        <CardDescription>
          {loading 
            ? "Loading comparison data..." 
            : hasData 
              ? `Real-time comparison between orders and revenue (${timeRange})`
              : `Comparison between items sold and revenue over the ${timeRange} (sample data)`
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
            <LineChart data={data} accessibilityLayer>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis 
                dataKey="date" 
                angle={-45}
                textAnchor="end"
                height={60}
              />
              {/* Y-axis for Quantity - Added domain to start at 0 and a label */}
              <YAxis
                yAxisId="left"
                domain={[0, "auto"]}
                label={{
                  value: "Quantity",
                  angle: -90,
                  position: "insideLeft",
                }}
              />
              {/* Y-axis for Revenue - Added a label for clarity */}
              <YAxis
                yAxisId="right"
                orientation="right"
                label={{
                  value: "Revenue",
                  angle: 90,
                  position: "insideRight",
                }}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="quantity"
                stroke="var(--chart-1)"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="revenue"
                stroke="var(--chart-2)"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Legend />
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
} 