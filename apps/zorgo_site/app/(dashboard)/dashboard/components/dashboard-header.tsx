import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import useDashboardStore from "@/stores/dashboard-store";

export function DashboardHeader({ mounted }: { mounted: boolean }) {
  // Get data directly from store
  const timeRange = useDashboardStore((state) => state.timeRange);
  const selectedLocationId = useDashboardStore(
    (state) => state.selectedLocationId
  );
  const locations = useDashboardStore((state) => state.locations);
  const loading = useDashboardStore((state) => state.loading);
  const performanceData = useDashboardStore((state) => state.performanceData);
  const setTimeRange = useDashboardStore((state) => state.setTimeRange);
  const setLocation = useDashboardStore((state) => state.setLocation);

  const hasData = performanceData.length > 0;

  // Handle location change
  const handleLocationChange = (value: string) => {
    if (value === "all") {
      setLocation(null);
    } else {
      setLocation(parseInt(value));
    }
  };

  const selectedLocationName = selectedLocationId
    ? locations.find((loc) => loc.location_id === selectedLocationId)
        ?.location_name || "Unknown Location"
    : "All Locations";

  return (
    <header className="sticky top-0 z-0 flex h-16 items-center gap-4 border-b bg-background px-6">
      <h1 className="text-xl font-semibold">Restaurant Sales Dashboard</h1>
      {mounted && !loading && (
        <div className="text-sm text-muted-foreground">
          {hasData ? (
            <span className="inline-flex items-center gap-1">
              <div className="h-2 w-2 bg-green-500 rounded-full"></div>
              Live Data - {selectedLocationName}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <div className="h-2 w-2 bg-yellow-500 rounded-full"></div>
              Sample Data - {selectedLocationName}
            </span>
          )}
        </div>
      )}
      <div className="ml-auto flex items-center gap-4">
        <Select
          value={mounted ? selectedLocationId?.toString() || "all" : "all"}
          onValueChange={handleLocationChange}
          disabled={!mounted || loading}
        >
          <SelectTrigger className="w-[200px]">
            <SelectValue
              placeholder={
                !mounted || loading ? "Loading locations..." : "Select location"
              }
            />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Locations</SelectItem>
            {mounted &&
              locations.map((location) => (
                <SelectItem
                  key={location.location_id}
                  value={location.location_id.toString()}
                >
                  {location.location_name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>

        <Select
          value={mounted ? timeRange : "year"}
          onValueChange={setTimeRange}
          disabled={!mounted}
        >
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
  );
}
