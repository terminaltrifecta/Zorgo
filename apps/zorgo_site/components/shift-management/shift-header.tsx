import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useState } from "react";

export function ShiftHeader() {
  const [selectedLocationId, setSelectedLocationId] = useState<string>("all");

  // Mock locations data - in a real app this would come from a store or props
  const locations = [
    { location_id: 1, location_name: "Downtown Main St" },
    { location_id: 2, location_name: "Westside Plaza" },
    { location_id: 3, location_name: "North Hills Mall" },
    { location_id: 4, location_name: "Airport Terminal" },
  ];

  const handleLocationChange = (value: string) => {
    setSelectedLocationId(value);
  };

  const selectedLocationName = selectedLocationId === "all" 
    ? "All Locations"
    : locations.find((loc) => loc.location_id.toString() === selectedLocationId)?.location_name || "Unknown Location";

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
            {locations.map((location) => (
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