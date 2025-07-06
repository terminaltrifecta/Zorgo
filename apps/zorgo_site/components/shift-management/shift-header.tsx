import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
import useShiftManagerStore from "@/stores/shift-manager-store";
import { supabase } from "@/lib/supabase";

export function ShiftHeader() {
  const { locations, ui, setSelectedLocation, init } = useShiftManagerStore();
  const [selectedLocationId, setSelectedLocationId] = useState<string>("all");
  const [testResult, setTestResult] = useState<string>("");

  // Debug: Log locations data to verify database integration
  useEffect(() => {
    // Log any potential issues with the data structure
    if (Object.keys(locations).length > 0) {
      const firstLocation = Object.values(locations)[0];
    }
  }, [locations, ui]);

  // Sync component state with store state when locations are loaded
  useEffect(() => {
    if (Object.keys(locations).length > 0 && ui.selectedLocationId) {
      setSelectedLocationId(ui.selectedLocationId.toString());
    }
  }, [locations, ui.selectedLocationId]);

  const handleLocationChange = (value: string) => {
    setSelectedLocationId(value);
    const locationId = value === "all" ? null : Number(value);
    setSelectedLocation(locationId);
  };

  const testDatabaseConnection = async () => {
    try {
      setTestResult("Testing database connection...");
      
      // Test 1: Fetch locations from staging schema
      const { data: locationsData, error: locError } = await supabase
        .schema("staging")
        .from("locations")
        .select("*")
        .limit(5);
      
      if (locError) {
        setTestResult(`Location fetch error: ${locError.message}`);
        return;
      }

      // Test 2: Fetch employees
      const { data: employeesData, error: empError } = await supabase
        .schema("staging")
        .from("employees")
        .select("*")
        .limit(5);

      if (empError) {
        setTestResult(`Employee fetch error: ${empError.message}`);
        return;
      }

      // Test 3: Fetch work periods
      const { data: workPeriodsData, error: wpError } = await supabase
        .schema("staging")
        .from("work_periods")
        .select("*")
        .limit(5);

      if (wpError) {
        setTestResult(`Work periods fetch error: ${wpError.message}`);
        return;
      }

      // Test 4: Fetch shifts with date validation
      const { data: shiftsData, error: shiftsError } = await supabase
        .schema("staging")
        .from("shifts")
        .select("*")
        .limit(5);

      if (shiftsError) {
        setTestResult(`Shifts fetch error: ${shiftsError.message}`);
        return;
      }

      // Test date parsing
      let dateTestResult = "✅";
      if (shiftsData && shiftsData.length > 0) {
        const sampleShift = shiftsData[0];
        try {
          const startDate = new Date(sampleShift.start_time);
          const endDate = new Date(sampleShift.end_time);
          
          if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
            dateTestResult = "❌ Invalid date format";
          } else {
            dateTestResult = `✅ Valid dates: ${startDate.toISOString()} - ${endDate.toISOString()}`;
          }
        } catch (error) {
          dateTestResult = `❌ Date parsing error: ${error}`;
        }
      }

      setTestResult(`✅ Database connection successful! Found ${locationsData?.length || 0} locations, ${employeesData?.length || 0} employees, ${workPeriodsData?.length || 0} work periods. ${dateTestResult}`);
      
      // Initialize the store with the first location if available
      if (locationsData && locationsData.length > 0) {
        const firstLocation = locationsData[0];
        if (firstLocation && typeof firstLocation.location_id === 'number') {
          const today = new Date();
          const dateString = today.getFullYear() + '-' + 
            String(today.getMonth() + 1).padStart(2, '0') + '-' + 
            String(today.getDate()).padStart(2, '0');
          await init(firstLocation.location_id, dateString);
        }
      }
      
    } catch (error) {
      setTestResult(`❌ Database test failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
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
        <Button 
          variant="outline" 
          size="sm" 
          onClick={testDatabaseConnection}
          className="text-xs"
        >
          Test DB
        </Button>
        {testResult && (
          <div className="text-xs text-muted-foreground max-w-xs truncate">
            {testResult}
          </div>
        )}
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