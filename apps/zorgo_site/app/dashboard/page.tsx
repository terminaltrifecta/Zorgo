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

// TypeScript interfaces for Supabase function return types
interface PerformanceSummary {
  location_id: number;
  location_name: string;
  total_sales: number;
  order_count: number;
  average_order_value: number;
}

interface PerformanceTimeseriesDataPoint {
  interval_start_date: string;
  location_id: number;
  location_name: string;
  total_sales: number;
  order_count: number;
  average_order_value: number;
}

// Chart data interface
interface ChartDataPoint {
  date: string;
  quantity: number;
  revenue: number;
}

// Mock data for sales over time (fallback)
const salesDataFallback = [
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
  const [timeRange, setTimeRange] = useState("year");
  const [performanceData, setPerformanceData] = useState<ChartDataPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Calculate date range based on selected time period
  const getDateRange = (range: string) => {
    const now = new Date();
    const endDate = now.toISOString();
    let startDate: string;

    switch (range) {
      case "week":
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        startDate = weekAgo.toISOString();
        break;
      case "month":
        const monthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
        startDate = monthAgo.toISOString();
        break;
      case "quarter":
        const quarterAgo = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
        startDate = quarterAgo.toISOString();
        break;
      case "year":
      default:
        const yearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
        startDate = yearAgo.toISOString();
        break;
    }

    return { startDate, endDate };
  };

  // Get appropriate interval based on time range
  const getInterval = (range: string) => {
    switch (range) {
      case "week":
        return "day";
      case "month":
        return "day";
      case "quarter":
        return "week";
      case "year":
      default:
        return "month";
    }
  };

  // Transform Supabase data to chart format
  const transformTimeseriesData = (data: PerformanceTimeseriesDataPoint[], range: string): ChartDataPoint[] => {
    // Group data by date and sum across all locations
    const groupedData = data.reduce((acc, item) => {
      // Parse the date and format it consistently based on the time range
      const date = new Date(item.interval_start_date);
      let formattedDate: string;

      switch (range) {
        case "week":
          formattedDate = date.toLocaleDateString('en-US', { 
            weekday: 'short',
            month: 'short', 
            day: 'numeric'
          });
          break;
        case "month":
          formattedDate = date.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric'
          });
          break;
        case "quarter":
          formattedDate = date.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric'
          });
          break;
        case "year":
        default:
          formattedDate = date.toLocaleDateString('en-US', { 
            month: 'short',
            year: 'numeric'
          });
          break;
      }
      
      if (!acc[formattedDate]) {
        acc[formattedDate] = {
          date: formattedDate,
          quantity: 0,
          revenue: 0,
        };
      }
      
      const currentEntry = acc[formattedDate];
      if (currentEntry) {
        currentEntry.quantity += item.order_count;
        currentEntry.revenue += item.total_sales;
      }
      
      return acc;
    }, {} as Record<string, ChartDataPoint>);

    // Sort by the original date to maintain chronological order
    return Object.values(groupedData).sort((a, b) => {
      // Create proper date objects for sorting
      let dateA: Date, dateB: Date;
      
      try {
        if (range === "year") {
          // For year format like "Jan 2024", parse directly
          dateA = new Date(a.date);
          dateB = new Date(b.date);
        } else {
          // For other formats, add current year if not present
          const currentYear = new Date().getFullYear();
          dateA = new Date(a.date.includes(',') ? a.date : `${a.date}, ${currentYear}`);
          dateB = new Date(b.date.includes(',') ? b.date : `${b.date}, ${currentYear}`);
        }
        
        return dateA.getTime() - dateB.getTime();
      } catch (error) {
        // Fallback to string comparison if date parsing fails
        return a.date.localeCompare(b.date);
      }
    });
  };

  useEffect(() => {
    async function fetchPerformanceSummary() {
      console.log(
        `DEBUG: Attempting to fetch performance summary for Franchise 1 (${timeRange})...`
      );

      const { startDate, endDate } = getDateRange(timeRange);
      const interval = getInterval(timeRange);
      const targetFranchiseId = 1;

      try {
        setIsLoading(true);
        const { data, error } = await supabase.rpc(
          "get_performance_timeseries",
          {
            p_franchise_id: targetFranchiseId,
            p_location_id: null,
            p_start_date: startDate,
            p_end_date: endDate,
            p_interval: interval,
          }
        );

        if (error) {
          console.error(
            "DEBUG: Supabase RPC error (get_performance_timeseries):",
            error.message
          );
          // Use fallback data on error
          setPerformanceData(salesDataFallback);
        } else {
          if (data && data.length > 0) {
            console.log(
              `DEBUG: Successfully fetched performance summary for Franchise 1 (${timeRange}):`,
              data
            );
            const transformedData = transformTimeseriesData(data as PerformanceTimeseriesDataPoint[], timeRange);
            setPerformanceData(transformedData);
          } else if (data) {
            console.log(
              `DEBUG: Performance summary for Franchise 1 (${timeRange}) returned no data (empty array). Using fallback data.`
            );
            setPerformanceData(salesDataFallback);
          } else {
            console.warn(
              `DEBUG: Performance summary for Franchise 1 (${timeRange}) returned null data. Using fallback data.`
            );
            setPerformanceData(salesDataFallback);
          }
        }
      } catch (e) {
        console.error(
          "DEBUG: Client-side error during the Supabase RPC call attempt:",
          e
        );
        // Use fallback data on error
        setPerformanceData(salesDataFallback);
      } finally {
        setIsLoading(false);
      }
    }

    fetchPerformanceSummary();
  }, [timeRange]); // Add timeRange as dependency

  // Use real data if available, otherwise fallback
  const salesData = performanceData.length > 0 ? performanceData : salesDataFallback;

  // Calculate KPIs
  const totalSales = salesData.reduce((sum, item) => sum + item.revenue, 0);
  const totalItems = salesData.reduce((sum, item) => sum + item.quantity, 0);
  const averageOrderValue = totalItems > 0 ? Math.round((totalSales / totalItems) * 100) / 100 : 0;
  const topSellingItem = topSellingItems[0]?.name;

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <header className="sticky top-16 z-10 flex h-16 items-center gap-4 border-b bg-background px-6">
        <h1 className="text-xl font-semibold">Restaurant Sales Dashboard</h1>
        {!isLoading && (
          <div className="text-sm text-muted-foreground">
            {performanceData.length > 0 ? (
              <span className="inline-flex items-center gap-1">
                <div className="h-2 w-2 bg-green-500 rounded-full"></div>
                Live Data
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <div className="h-2 w-2 bg-yellow-500 rounded-full"></div>
                Sample Data
              </span>
            )}
          </div>
        )}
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
                  {isLoading 
                    ? "Loading order data..." 
                    : performanceData.length > 0 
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
                )}
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Revenue Over Time</CardTitle>
                  <CardDescription>
                    {isLoading 
                      ? "Loading revenue data..." 
                      : performanceData.length > 0 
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
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Quantity vs Revenue</CardTitle>
                  <CardDescription>
                    {isLoading 
                      ? "Loading comparison data..." 
                      : performanceData.length > 0 
                        ? `Real-time comparison between orders and revenue (${timeRange})`
                        : `Comparison between items sold and revenue over the ${timeRange} (sample data)`
                    }
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-[300px] pt-4">
                  {isLoading ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="text-muted-foreground">Loading chart data...</div>
                    </div>
                  ) : (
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
                  )}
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
                  {isLoading 
                    ? "Loading trends data..." 
                    : performanceData.length > 0 
                      ? `Real-time trends in order count and revenue from your franchise (${timeRange})`
                      : `Trends in sales quantity and revenue over the ${timeRange} (sample data)`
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
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
