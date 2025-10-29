"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Edit3, Save, Plus, Settings, Loader2, LayoutList, MapPin } from "lucide-react";
import { DashboardGrid } from "@/app/(dashboard)/dashboard/components/dashboard-grid";
import { WidgetCatalog } from "@/app/(dashboard)/dashboard/components/widget-catalog";
import { DashboardSettings } from "@/app/(dashboard)/dashboard/components/dashboard-settings";
import useDashboardStore from "@/stores/dashboard-store";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { getUserFranchiseInfo, Location } from "@/utils/async-utils";

export default function Dashboard() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth(true);
  const { isEditMode, setEditMode, saveLayoutConfig, init, isLoading, error, layoutWidgets, setSelectedLocationId: setStoreLocation, setUserLocations } =
    useDashboardStore();

  const [showCatalog, setShowCatalog] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  // Location dropdown state
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<number | "all">("all");

  // Fetch user locations
  useEffect(() => {
    async function fetchLocations() {
      if (!user?.id) return;
      const info = await getUserFranchiseInfo(user.id);
      if (info?.user_locations) {
        setLocations(info.user_locations);
        setUserLocations(info.user_locations);
      }
    }
    fetchLocations();
  }, [user?.id]);

  // Initialize dashboard when user is authenticated
  useEffect(() => {
    if (user?.id && isAuthenticated) {
      init(user.id);
    }
  }, [user?.id, isAuthenticated, init]);

  // Sync initial default
  useEffect(() => {
    setStoreLocation("all");
  }, []);

  const handleSave = async () => {
    if (!user?.id) return;

    await saveLayoutConfig(user.id);
    setEditMode(false);
  };

  // Loading state
  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 aria-hidden="true" className="h-8 w-8 animate-spin mx-auto mb-4 text-purple-600" />
          <p className="text-muted-foreground">
            {authLoading
              ? "Checking authentication..."
              : "Loading dashboard..."}
          </p>
        </div>
      </div>
    );
  }

  // Authentication check
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-2">Access Denied</h2>
          <p className="text-muted-foreground">
            Please log in to access your dashboard.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm">
        <div className="flex items-center justify-between p-6">
          <div className="flex-1 max-w-md">
            <h1 className="text-3xl font-bold text-gray-900">
              Dashboard
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Search button / input */}
            <div className="flex items-center gap-4">
              {showSearch ? (
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
                  <Input
                    autoFocus
                    placeholder="Search widgets..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onBlur={() => {
                      if (searchQuery === "") setShowSearch(false);
                    }}
                    className="pl-10 w-64 transition-all duration-200"
                  />
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="icon"
                  className="bg-white hover:bg-gray-100 rounded-full border"
                  onClick={() => setShowSearch(true)}
                >
                  <Search className="h-4 w-4 text-muted-foreground" />
                </Button>
              )}
            </div>

            {/* Settings icon */}
            <Button
              onClick={() => setShowSettings(true)}
              variant="outline"
              size="icon"
              className="hover:border-purple-500"
            >
              <Settings className="h-4 w-4" />
            </Button>

            {/* Edit layout or buttons group */}
            {isEditMode ? (
              <div className="flex gap-2">
                <Button
                  onClick={() => setShowCatalog(true)}
                  variant="outline"
                  className="gap-2 hover:border-purple-500"
                >
                  <Plus className="w-4 h-4" />
                  Add Widget
                </Button>
                <Button
                  onClick={() => {
                    if (user?.id) {
                      init(user.id); // revert to saved layout
                    }
                    setEditMode(false);
                  }}
                  className="gap-2 bg-red-600 hover:bg-red-700 text-white"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSave}
                  className="gap-2 bg-green-600 hover:bg-green-700 text-white"
                >
                  <Save className="w-4 h-4" />
                  Save Layout
                </Button>
              </div>
            ) : (
              <Button
                onClick={() => setEditMode(true)}
                variant="outline"
                className="gap-2 hover:border-purple-500"
              >
                <Edit3 className="w-4 h-4" />
                Edit Layout
              </Button>
            )}

            {/* Location Dropdown (hidden in edit mode) */}
            {!isEditMode && (
              <Select
                value={String(selectedLocationId)}
                onValueChange={(val) => {
                  setSelectedLocationId(val === "all" ? "all" : Number(val));
                  setStoreLocation(val === "all" ? "all" : Number(val));
                }}
              >
                <SelectTrigger className="w-56">
                  <MapPin className="h-4 w-4 mr-2 text-muted-foreground" />
                  <SelectValue placeholder="Select Location" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Locations</SelectItem>
                  {locations.map((loc) => (
                    <SelectItem
                      key={loc.location_id}
                      value={String(loc.location_id)}
                    >
                      {loc.location_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
      </header>

      {/* Error Display */}
      {error && (
        <div className="mx-6 mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {/* Dashboard Grid */}
      <div className="flex-1 py-6 px-0">
        <div
          className={cn(
            "transition-all duration-200 pb-18",
            isEditMode && "ring-2 ring-purple-500/20 rounded-lg p-4"
          )}
        >
          {layoutWidgets.length === 0 && !isEditMode ? (
            <div className="flex flex-col items-center justify-center py-24 space-y-4 text-center">
              <LayoutList className="w-10 h-10 text-purple-600" />
              <p className="text-xl font-semibold text-gray-700">Your dashboard is empty</p>
              <p className="text-sm text-gray-500 max-w-xs">Add your first widget to start customizing your workspace.</p>
              <Button
                onClick={() => {
                  setEditMode(true);
                  setShowCatalog(true);
                }}
                className="gap-2 bg-purple-600 hover:bg-purple-700 text-white"
              >
                <Plus className="w-4 h-4" />
                Add Widget
              </Button>
            </div>
          ) : (
            <DashboardGrid />
          )}
        </div>
      </div>

      {/* Edit Mode Indicator */}
      {isEditMode && (
        <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-purple-600 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2">
          <div className="h-2 w-2 bg-white rounded-full animate-pulse" />
          <span className="text-sm font-medium">Edit Mode Active</span>
        </div>
      )}

      {/* Widget Catalog Modal */}
      <WidgetCatalog open={showCatalog} onOpenChange={setShowCatalog} />

      {/* Settings Modal */}
      <DashboardSettings open={showSettings} onOpenChange={setShowSettings} />
    </div>
  );
}
