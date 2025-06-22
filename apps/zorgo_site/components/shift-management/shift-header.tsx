import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useState } from "react";
import useShiftManagerStore from "@/stores/shift-manager-store";

export function ShiftHeader() {
  const { locations, ui, setSelectedLocation } = useShiftManagerStore();
  const [selectedLocationId, setSelectedLocationId] = useState<string>("all");

  const handleLocationChange = (value: string) => {
    setSelectedLocationId(value);
    const locationId = value === "all" ? null : Number(value);
    setSelectedLocation(locationId);
  };

  const selectedLocationName = selectedLocationId === "all" 
    ? "All Locations"
    : locations[Number(selectedLocationId)]?.location_name || "Unknown Location";

  return (
    <header className="sticky top-0 z-0 flex h-16 items-center gap-4 border-b bg-background px-6">
      <h1 className="text-xl font-semibold">Shift Management</h1>
      <div className="text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse"></div>
          Live Schedule - {selectedLocationName}
        </span>
      </div>
      <div className="ml-auto flex items-center gap-4">
        <Select
          value={selectedLocationId}
          onValueChange={handleLocationChange}
        >
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Select location" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Locations</SelectItem>
            {Object.values(locations).map((location) => (
              <SelectItem
                key={location.location_id}
                value={location.location_id.toString()}
              >
                {location.location_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </header>
  );
} 