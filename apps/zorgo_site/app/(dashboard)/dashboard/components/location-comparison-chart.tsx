import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import useDashboardStore from "@/stores/dashboard-store";

export function LocationComparisonChart({ mounted }: { mounted: boolean }) {
  const [newLocationId, setNewLocationId] = useState<string>("");
  
  // Get data directly from store
  const allLocations = useDashboardStore(state => state.locations);
  const selectedLocationIds = useDashboardStore(state => state.comparisonLocationIds);
  const locationData = useDashboardStore(state => state.locationData);
  const timeRange = useDashboardStore(state => state.timeRange);
  const loading = useDashboardStore(state => state.loading);
  const addComparison = useDashboardStore(state => state.addComparison);
  const removeComparison = useDashboardStore(state => state.removeComparison);

  // Calculate available locations
  const availableLocations = allLocations.filter(l => !selectedLocationIds.includes(l.location_id));

  const chartConfig = useMemo(() => {
    const config: any = {};
    selectedLocationIds.forEach((id, i) => {
      const location = allLocations.find(l => l.location_id === id);
      config[`location_${id}`] = {
        label: location?.location_name || `Location ${id}`,
        color: `var(--chart-${(i % 5) + 1})`, //forces it to be colors 1-5
      };
    });
    return config;
  }, [selectedLocationIds, allLocations]);

  const combinedData = useMemo(() => {
    if (!selectedLocationIds.length) return [];
    
    // Get all unique dates with their time objects
    const allDateTimeMap = new Map<string, Date>();
    selectedLocationIds.forEach(id => {
      (locationData[id] || []).forEach(item => {
        allDateTimeMap.set(item.date, item.time);
      });
    });

    // Sort dates chronologically using the time objects
    const sortedDates = Array.from(allDateTimeMap.entries())
      .sort(([, timeA], [, timeB]) => timeA.getTime() - timeB.getTime())
      .map(([date]) => date);

    return sortedDates.map(date => {
      const dataPoint: any = { date };
      selectedLocationIds.forEach(id => {
        const point = (locationData[id] || []).find(item => item.date === date);
        dataPoint[`location_${id}`] = point?.revenue || 0;
      });
      return dataPoint;
    });
  }, [selectedLocationIds, locationData]);

  const handleAddLocation = () => {
    if (newLocationId && !selectedLocationIds.includes(parseInt(newLocationId))) {
      addComparison(parseInt(newLocationId));
      setNewLocationId("");
    }
  };

  const handleRemoveLocation = (id: number) => {
    removeComparison(id);
  };

  if (!mounted || loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Location Revenue Comparison</CardTitle>
          <CardDescription>Loading comparison data...</CardDescription>
        </CardHeader>
        <CardContent className="h-[400px] flex items-center justify-center">
          <div className="text-muted-foreground">Loading comparison data...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Location Revenue Comparison</CardTitle>
        <CardDescription>Compare revenue performance across locations over {timeRange}</CardDescription>
        
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {selectedLocationIds.map((id, i) => {
              const location = allLocations.find(l => l.location_id === id);
              return (
                <div key={id} className="flex items-center gap-2 bg-muted px-3 py-1 rounded-md">
                  <div 
                    className="h-3 w-3 rounded-full" 
                    style={{ backgroundColor: `var(--chart-${(i % 5) + 1})` }}
                  />
                  <span className="text-sm">{location?.location_name || `Location ${id}`}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-4 w-4 p-0"
                    onClick={() => handleRemoveLocation(id)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              );
            })}
          </div>
          
          {availableLocations.length > 0 && (
            <div className="flex gap-2 items-center">
              <Select value={newLocationId} onValueChange={setNewLocationId}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Add location..." />
                </SelectTrigger>
                <SelectContent>
                  {availableLocations.map(l => (
                    <SelectItem key={l.location_id} value={l.location_id.toString()}>
                      {l.location_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={handleAddLocation} disabled={!newLocationId} size="sm">
                Add
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      
      <CardContent className="h-[400px] pt-4">
        {selectedLocationIds.length === 0 ? (
          <div className="flex items-center justify-center h-full text-center">
            <div>
              <h3 className="text-lg font-medium">No locations selected</h3>
              <p className="text-muted-foreground">Select locations to compare revenue performance</p>
            </div>
          </div>
        ) : combinedData.length === 0 ? (
          <div className="flex items-center justify-center h-full text-center">
            <div>
              <h3 className="text-lg font-medium">No data available</h3>
              <p className="text-muted-foreground">No data found for selected locations and time range</p>
            </div>
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-full w-full">
            <LineChart data={combinedData} accessibilityLayer>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" angle={-45} textAnchor="end" height={60} />
              <YAxis />
              <ChartTooltip content={<ChartTooltipContent />} />
              {selectedLocationIds.map((id, i) => (
                <Line
                  key={id}
                  type="monotone"
                  dataKey={`location_${id}`}
                  name={allLocations.find(l => l.location_id === id)?.location_name || `Location ${id}`}
                  stroke={`var(--chart-${(i % 5) + 1})`}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              ))}
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}