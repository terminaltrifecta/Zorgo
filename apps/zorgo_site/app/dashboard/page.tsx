"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CreditCard,
  DollarSign,
  Users,
  Utensils,
} from "lucide-react";
import { supabase } from "@/utils/supabase/client";

// Mock data for sales over time
const salesData = [
  { date: "Jan", quantity: 2010, revenue: 2400 },
  { date: "Feb", quantity: 150, revenue: 3000 },
  { date: "Mar", quantity: 180, revenue: 3600 },
  { date: "Apr", quantity: 170, revenue: 3400 },
  { date: "May", quantity: 200, revenue: 4000 },
  { date: "Jun", quantity: 250, revenue: 5000 },
  { date: "Jul", quantity: 280, revenue: 5600 },
  { date: "Aug", quantity: 260, revenue: 5200 },
  { date: "Sep", quantity: 300, revenue: 6000 },
  { date: "Oct", quantity: 330, revenue: 6600 },
  { date: "Nov", quantity: 350, revenue: 7000 },
  { date: "Dec", quantity: 400, revenue: 8000 },
];

// Mock data for top selling items
const topSellingItems = [
  { name: "Pizza Margherita", quantity: 320, revenue: 6400 },
  { name: "Pasta Carbonara", quantity: 280, revenue: 5600 },
  { name: "Tiramisu", quantity: 220, revenue: 4400 },
  { name: "Caesar Salad", quantity: 180, revenue: 3600 },
  { name: "Garlic Bread", quantity: 150, revenue: 1500 },
];

// Chart configuration
const chartConfig = {
  quantity: {
    label: "Quantity",
    color: "hsl(var(--chart-1))",
  },
  revenue: {
    label: "Revenue",
    color: "hsl(var(--chart-2))",
  },
};

export default function Dashboard() {
  useEffect(() => {
    async function fetchPerformanceSummary() {
      console.log(
        "DEBUG: Attempting to fetch performance summary for Franchise 1..."
      );

      const veryStartDate = "1970-01-01T00:00:00Z"; // Or a date relevant to your data's start
      const currentEndDate = new Date().toISOString(); // Up to the current moment
      const targetFranchiseId = 1;

      try {
        const { data, error } = await supabase.rpc(
          "get_performance_timeseries",
          {
            p_franchise_id: targetFranchiseId,
            p_location_id: null, // null for all locations in the franchise
            p_start_date: veryStartDate,
            p_end_date: currentEndDate,
            p_interval: "day",
          }
        );

        if (error) {
          console.error(
            "DEBUG: Supabase RPC error (get_performance_summary):",
            error.message
          );
        } else {
          if (data && data.length > 0) {
            console.log(
              "DEBUG: Successfully fetched performance summary for Franchise 1:",
              data
            );
          } else if (data) {
            console.log(
              "DEBUG: Performance summary for Franchise 1 returned no data (empty array). This could mean no orders or locations match the criteria."
            );
          } else {
            console.warn(
              "DEBUG: Performance summary for Franchise 1 returned null data without a Supabase error. Check function parameters or if the function exists."
            );
          }
        }
      } catch (e) {
        console.error(
          "DEBUG: Client-side error during the Supabase RPC call attempt:",
          e
        );
      }
    }

    fetchPerformanceSummary();
  }, []);

  const [timeRange, setTimeRange] = useState("year");

  // Calculate KPIs
  const totalSales = salesData.reduce((sum, item) => sum + item.revenue, 0);
  const totalItems = salesData.reduce((sum, item) => sum + item.quantity, 0);
  const averageOrderValue = Math.round((totalSales / totalItems) * 100) / 100;
  const topSellingItem = topSellingItems[0]?.name;

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <header className="sticky top-16 z-10 flex h-16 items-center gap-4 border-b bg-background px-6">
        <h1 className="text-xl font-semibold">Restaurant Sales Dashboard</h1>
        <div className="ml-auto flex items-center gap-4">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select time range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Last Week</SelectItem>
              <SelectItem value="month">Last Month</SelectItem>
              <SelectItem value="quarter">Last Quarter</SelectItem>
              <SelectItem value="year">Last Year</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </header>

      <main className="flex-1 space-y-6 p-6">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Revenue
              </CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                ${totalSales.toLocaleString()}
              </div>
              <div className="flex items-center text-sm text-muted-foreground">
                <ArrowUpIcon className="mr-1 h-4 w-4 text-emerald-500" />
                <span className="text-emerald-500">12%</span>
                <span className="ml-1">from previous period</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Average Order Value
              </CardTitle>
              <CreditCard className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${averageOrderValue}</div>
              <div className="flex items-center text-sm text-muted-foreground">
                <ArrowUpIcon className="mr-1 h-4 w-4 text-emerald-500" />
                <span className="text-emerald-500">8%</span>
                <span className="ml-1">from previous period</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Items Sold
              </CardTitle>
              <Utensils className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {totalItems.toLocaleString()}
              </div>
              <div className="flex items-center text-sm text-muted-foreground">
                <ArrowUpIcon className="mr-1 h-4 w-4 text-emerald-500" />
                <span className="text-emerald-500">18%</span>
                <span className="ml-1">from previous period</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Top Selling Item
              </CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{topSellingItem}</div>
              <div className="flex items-center text-sm text-muted-foreground">
                <span>320 units sold</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="sales" className="space-y-4">
          <TabsList>
            <TabsTrigger value="sales">Sales Overview</TabsTrigger>
            <TabsTrigger value="items">Top Items</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
          </TabsList>

          <TabsContent value="sales" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Sales Quantity Over Time</CardTitle>
                <CardDescription>
                  Number of items sold over the selected time period
                </CardDescription>
              </CardHeader>
              <CardContent className="h-[400px] pt-4">
                <ChartContainer config={chartConfig} className="h-full w-full">
                  <LineChart data={salesData} accessibilityLayer>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" />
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
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Revenue Over Time</CardTitle>
                  <CardDescription>
                    Total revenue over the selected time period
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-[300px] pt-4">
                  <ChartContainer
                    config={chartConfig}
                    className="h-full w-full"
                  >
                    <AreaChart data={salesData} accessibilityLayer>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="date" />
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
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Quantity vs Revenue</CardTitle>
                  <CardDescription>
                    Comparison between items sold and revenue
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-[300px] pt-4">
                  <ChartContainer
                    config={chartConfig}
                    className="h-full w-full"
                  >
                    <LineChart data={salesData} accessibilityLayer>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="date" />
                      {/* Y-axis for Quantity - Added domain to start at 0 and a label */}
                      <YAxis
                        yAxisId="left"
                        domain={[0, "auto"]} // Ensures the quantity axis starts at 0
                        label={{
                          value: "Quantity",
                          angle: -90,
                          position: "insideLeft",
                        }} // Added axis label
                      />
                      {/* Y-axis for Revenue - Added a label for clarity */}
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        label={{
                          value: "Revenue",
                          angle: 90,
                          position: "insideRight",
                        }} // Added axis label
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
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="items" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Top Selling Items</CardTitle>
                <CardDescription>
                  Best performing menu items by quantity sold
                </CardDescription>
              </CardHeader>
              <CardContent className="h-[400px] pt-4">
                <ChartContainer config={chartConfig} className="h-full w-full">
                  <BarChart
                    data={topSellingItems}
                    layout="vertical"
                    accessibilityLayer
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="name" width={150} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar
                      dataKey="quantity"
                      fill="hsl(var(--chart-1))"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="trends" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Sales Trends</CardTitle>
                <CardDescription>
                  Monthly trends in sales quantity and revenue
                </CardDescription>
              </CardHeader>
              <CardContent className="h-[400px] pt-4">
                <ChartContainer config={chartConfig} className="h-full w-full">
                  <BarChart data={salesData} accessibilityLayer>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar
                      dataKey="quantity"
                      fill="hsl(var(--chart-1))"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="revenue"
                      fill="hsl(var(--chart-2))"
                      radius={[4, 4, 0, 0]}
                    />
                    <Legend />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
